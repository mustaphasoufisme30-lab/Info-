import crypto from 'node:crypto';
import {
  parseCookieHeader,
  resolveFirebaseProjectId,
  verifyFirebaseIdToken,
  type AssistantServerDeps,
} from './assistantServer';
import {
  LOGIN_LOCKOUT_DURATION_MS,
  MAX_FAILED_LOGIN_ATTEMPTS,
  STUDENT_AUTH_MESSAGES,
  createLoginRateLimiter,
  normalizeSecretCode,
  type LoginRateLimiter,
} from './studentAuthLogic';

const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');
const SESSION_COOKIE_NAME = 'robotix_student_session';
const BROWSER_ID_COOKIE_NAME = 'robotix_auth_cid';
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days

interface FirestoreFieldValue {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
}

interface FirestoreDocRaw {
  name?: string;
  fields?: Record<string, FirestoreFieldValue>;
}

export interface StudentAuthServerResponse {
  status: number;
  body: Record<string, unknown>;
  setCookies?: string[];
}

export interface StudentAuthFailedLogEntry {
  event: 'student_login_failed';
  timestamp: string;
  ip: string;
  browserKey: string;
  codeHashPrefix: string;
  attempts: number;
  locked: boolean;
  reason: string;
}

export interface StudentAuthServerDeps {
  fetchFn?: typeof fetch;
  nowFn?: () => Date;
  rateLimiter?: LoginRateLimiter;
  logFailureFn?: (entry: StudentAuthFailedLogEntry) => void;
  verifyIdTokenFn?: (
    token: string,
    projectId: string,
    deps: AssistantServerDeps
  ) => Promise<{ uid: string; email?: string } | null>;
  getServiceAccountTokenFn?: (
    env: Record<string, string | undefined>,
    fetchFn: typeof fetch,
    now: Date
  ) => Promise<string | null>;
}

let cachedAuthSaToken: { token: string; expiresAt: number; clientEmail: string } | null = null;
const defaultRateLimiter = createLoginRateLimiter(
  MAX_FAILED_LOGIN_ATTEMPTS,
  LOGIN_LOCKOUT_DURATION_MS
);

function getHeader(
  headers: Record<string, string | string[] | undefined> | undefined,
  name: string
): string {
  if (!headers) return '';
  const target = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === target) {
      return Array.isArray(v) ? v[0] ?? '' : v ?? '';
    }
  }
  return '';
}

function resolveSessionSecret(env: Record<string, string | undefined>): Buffer {
  const raw =
    (env.SESSION_SECRET ?? '').trim() ||
    (env.ASSISTANT_SESSION_SECRET ?? '').trim() ||
    EPHEMERAL_SESSION_SECRET;
  return crypto.createHash('sha256').update(`robotix-student-auth:${raw}`).digest();
}

export function hashSecretCode(code: string): string {
  const normalized = normalizeSecretCode(code);
  return crypto.createHash('sha256').update(`robotix-code:${normalized}`).digest('hex');
}

export function createStudentSessionToken(
  payload: { eleveId: string; classe: string; iat: number; exp: number },
  env: Record<string, string | undefined>
): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', resolveSessionSecret(env))
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyStudentSessionToken(
  token: string | undefined | null,
  env: Record<string, string | undefined>,
  nowSec = Math.floor(Date.now() / 1000)
): { eleveId: string; classe: string } | null {
  if (!token || typeof token !== 'string') return null;
  const dot = token.indexOf('.');
  if (dot <= 0) return null;
  const encoded = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = crypto
    .createHmac('sha256', resolveSessionSecret(env))
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      eleveId?: unknown;
      classe?: unknown;
      exp?: unknown;
    };
    if (typeof parsed.eleveId !== 'string' || !parsed.eleveId) return null;
    if (typeof parsed.exp !== 'number' || parsed.exp <= nowSec) return null;
    return { eleveId: parsed.eleveId, classe: typeof parsed.classe === 'string' ? parsed.classe : '' };
  } catch {
    return null;
  }
}

function isHttpsRequest(
  headers: Record<string, string | string[] | undefined> | undefined,
  env: Record<string, string | undefined>
): boolean {
  const proto = getHeader(headers, 'x-forwarded-proto').split(',')[0]?.trim().toLowerCase();
  if (proto === 'https') return true;
  if (env.VERCEL === '1') return true;
  return false;
}

function buildCookieString(
  name: string,
  value: string,
  maxAgeSeconds: number,
  https: boolean
): string {
  const parts = [
    `${encodeURIComponent(name)}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    https ? 'SameSite=None' : 'SameSite=Lax',
    `Max-Age=${Math.max(0, Math.floor(maxAgeSeconds))}`,
  ];
  if (https) {
    parts.push('Secure');
    parts.push('Partitioned');
  }
  return parts.join('; ');
}

function checkSameOriginOrCustomHeader(
  headers: Record<string, string | string[] | undefined> | undefined
): boolean {
  const xrw = getHeader(headers, 'x-requested-with').trim();
  if (xrw) return true;
  const origin = getHeader(headers, 'origin').trim();
  if (!origin) return true; // Non-browser clients (curl/unit tests)
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const expectedHost = (
      getHeader(headers, 'x-forwarded-host').split(',')[0]?.trim() ||
      getHeader(headers, 'host').trim()
    ).toLowerCase();
    return Boolean(expectedHost && originHost === expectedHost);
  } catch {
    return false;
  }
}

function resolveClientKeys(
  headers: Record<string, string | string[] | undefined> | undefined,
  remoteIp?: string
): { ip: string; browserId: string; ipKey: string; browserKey: string; newBrowserCookie?: string } {
  const forwarded = getHeader(headers, 'x-forwarded-for').split(',')[0]?.trim();
  const ip = (forwarded || remoteIp || 'unknown-ip').slice(0, 80);
  const cookies = parseCookieHeader(getHeader(headers, 'cookie'));
  const existingCid = cookies[BROWSER_ID_COOKIE_NAME]?.trim();
  const isValidCid = Boolean(existingCid && /^[a-f0-9]{16,64}$/i.test(existingCid));
  const browserId = isValidCid ? existingCid! : crypto.randomBytes(16).toString('hex');
  return {
    ip,
    browserId,
    ipKey: `ip:${ip}`,
    browserKey: `br:${browserId}`,
    newBrowserCookie: isValidCid ? undefined : browserId,
  };
}

function firestoreDocBase(projectId: string): string {
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/(default)/documents`;
}

function readStr(fields: Record<string, FirestoreFieldValue> | undefined, key: string): string {
  const v = fields?.[key]?.stringValue;
  return typeof v === 'string' ? v : '';
}

function extractDocId(name: string | undefined): string {
  if (!name) return '';
  const parts = name.split('/');
  return parts[parts.length - 1] ?? '';
}

async function getServiceAccountToken(
  env: Record<string, string | undefined>,
  fetchFn: typeof fetch,
  now: Date
): Promise<string | null> {
  const rawJson = (
    env.FIREBASE_SERVICE_ACCOUNT_JSON ||
    env.GOOGLE_SERVICE_ACCOUNT_JSON ||
    ''
  ).trim();
  if (!rawJson) return null;

  let creds: { client_email?: string; private_key?: string; token_uri?: string };
  try {
    creds = JSON.parse(rawJson) as {
      client_email?: string;
      private_key?: string;
      token_uri?: string;
    };
  } catch {
    return null;
  }

  const clientEmail = creds.client_email?.trim();
  const privateKey = creds.private_key?.replace(/\\n/g, '\n');
  const tokenUri = creds.token_uri?.trim() || 'https://oauth2.googleapis.com/token';
  if (!clientEmail || !privateKey) return null;

  const nowSec = Math.floor(now.getTime() / 1000);
  if (
    cachedAuthSaToken &&
    cachedAuthSaToken.clientEmail === clientEmail &&
    cachedAuthSaToken.expiresAt > nowSec + 60
  ) {
    return cachedAuthSaToken.token;
  }

  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const claim = Buffer.from(
    JSON.stringify({
      iss: clientEmail,
      scope: 'https://www.googleapis.com/auth/datastore',
      aud: tokenUri,
      iat: nowSec,
      exp: nowSec + 3600,
    })
  ).toString('base64url');
  const signingInput = `${header}.${claim}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(signingInput);
  const signature = signer.sign(privateKey, 'base64url');
  const assertion = `${signingInput}.${signature}`;

  const resp = await fetchFn(tokenUri, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }).toString(),
  });
  if (!resp.ok) return null;
  const json = (await resp.json().catch(() => ({}))) as {
    access_token?: string;
    expires_in?: number;
  };
  if (!json.access_token) return null;

  cachedAuthSaToken = {
    clientEmail,
    token: json.access_token,
    expiresAt: nowSec + Math.max(300, Number(json.expires_in ?? 3600)),
  };
  return cachedAuthSaToken.token;
}

async function queryStudentAuthByHash(
  projectId: string,
  codeHash: string,
  saToken: string,
  fetchFn: typeof fetch
): Promise<{ eleveId: string } | null> {
  const res = await fetchFn(`${firestoreDocBase(projectId)}:runQuery`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${saToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'student_auth' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'codeSecretHash' },
            op: 'EQUAL',
            value: { stringValue: codeHash },
          },
        },
        limit: 1,
      },
    }),
  });
  if (!res.ok) return null;
  const rows = (await res.json().catch(() => [])) as Array<{ document?: FirestoreDocRaw }>;
  const doc = rows.find((r) => r.document)?.document;
  if (!doc) return null;
  const eleveId = readStr(doc.fields, 'eleveId') || extractDocId(doc.name);
  return eleveId ? { eleveId } : null;
}

async function queryLegacyStudentByCode(
  projectId: string,
  rawCode: string,
  normalizedCode: string,
  saToken: string | null,
  fetchFn: typeof fetch
): Promise<{ eleveId: string; fields: Record<string, FirestoreFieldValue> } | null> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (saToken) headers.Authorization = `Bearer ${saToken}`;

  const rawTrimmed = rawCode.trim();
  const candidates = Array.from(
    new Set([normalizedCode, rawTrimmed, rawTrimmed.toUpperCase(), rawTrimmed.toLowerCase()].filter(Boolean))
  );

  // Fast indexed equality lookup against existing collections/fields
  for (const collectionId of ['students', 'eleves'] as const) {
    for (const fieldPath of ['codeEleve', 'codeSecret'] as const) {
      for (const candidate of candidates) {
        const res = await fetchFn(`${firestoreDocBase(projectId)}:runQuery`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            structuredQuery: {
              from: [{ collectionId }],
              where: {
                fieldFilter: {
                  field: { fieldPath },
                  op: 'EQUAL',
                  value: { stringValue: candidate },
                },
              },
              limit: 1,
            },
          }),
        });
        if (!res.ok) continue;
        const rows = (await res.json().catch(() => [])) as Array<{ document?: FirestoreDocRaw }>;
        const doc = rows.find((r) => r.document)?.document;
        if (doc?.fields) {
          const eleveId = extractDocId(doc.name);
          if (eleveId) return { eleveId, fields: doc.fields };
        }
      }
    }
  }

  // Fallback server-side normalized scan for existing codes that may contain spaces or mixed case
  const getHeaders: Record<string, string> = {};
  if (saToken) getHeaders.Authorization = `Bearer ${saToken}`;
  for (const collectionId of ['students', 'eleves'] as const) {
    let pageToken = '';
    for (let page = 0; page < 5; page++) {
      const qs = pageToken
        ? `?pageSize=300&pageToken=${encodeURIComponent(pageToken)}`
        : '?pageSize=300';
      const res = await fetchFn(`${firestoreDocBase(projectId)}/${collectionId}${qs}`, {
        method: 'GET',
        headers: getHeaders,
      });
      if (!res.ok) break;
      const json = (await res.json().catch(() => ({}))) as {
        documents?: FirestoreDocRaw[];
        nextPageToken?: string;
      };
      const docs = Array.isArray(json.documents) ? json.documents : [];
      for (const doc of docs) {
        if (!doc.fields) continue;
        const storedCode =
          readStr(doc.fields, 'codeEleve') || readStr(doc.fields, 'codeSecret');
        if (storedCode && normalizeSecretCode(storedCode) === normalizedCode) {
          const eleveId = extractDocId(doc.name);
          if (eleveId) return { eleveId, fields: doc.fields };
        }
      }
      if (!json.nextPageToken) break;
      pageToken = json.nextPageToken;
    }
  }

  return null;
}

async function fetchStudentProfileById(
  projectId: string,
  eleveId: string,
  saToken: string | null,
  fetchFn: typeof fetch
): Promise<{
  id: string;
  nom: string;
  prenom: string;
  classe: string;
  groupe: string;
  avatar: string;
  photo_URL?: string;
} | null> {
  const headers: Record<string, string> = {};
  if (saToken) headers.Authorization = `Bearer ${saToken}`;

  for (const col of ['eleves', 'students'] as const) {
    const res = await fetchFn(`${firestoreDocBase(projectId)}/${col}/${encodeURIComponent(eleveId)}`, {
      method: 'GET',
      headers,
    });
    if (!res.ok) continue;
    const doc = (await res.json().catch(() => null)) as FirestoreDocRaw | null;
    if (!doc?.fields) continue;
    return {
      id: eleveId,
      nom: readStr(doc.fields, 'nom'),
      prenom: readStr(doc.fields, 'prenom'),
      classe: readStr(doc.fields, 'classe') || '1APIC',
      groupe: readStr(doc.fields, 'groupe') || 'Groupe A',
      avatar: readStr(doc.fields, 'avatar') || 'garcon',
      photo_URL: readStr(doc.fields, 'photo_URL') || undefined,
    };
  }
  return null;
}

async function upsertStudentAuthDoc(
  projectId: string,
  eleveId: string,
  codeSecretHash: string,
  saToken: string,
  nowIso: string,
  fetchFn: typeof fetch
): Promise<boolean> {
  const url = `${firestoreDocBase(projectId)}/student_auth/${encodeURIComponent(
    eleveId
  )}?updateMask.fieldPaths=eleveId&updateMask.fieldPaths=codeSecretHash&updateMask.fieldPaths=updatedAt`;
  const res = await fetchFn(url, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${saToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      fields: {
        eleveId: { stringValue: eleveId },
        codeSecretHash: { stringValue: codeSecretHash },
        updatedAt: { stringValue: nowIso },
      },
    }),
  });
  return res.ok;
}

function defaultLogFailure(entry: StudentAuthFailedLogEntry): void {
  console.warn('[student-auth-failure]', JSON.stringify(entry));
}

function parseAllowedProfEmails(env: Record<string, string | undefined>): Set<string> {
  const raw = (env.PROF_ALLOWED_EMAILS ?? '').trim();
  const emails = raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return new Set(emails);
}

/**
 * POST /api/auth/eleve/login-by-code
 * Authenticates a student using ONLY their unique secret code (hashed server-side).
 * Enforces anti-brute-force: 3 failed attempts -> 5-minute block per IP/browser.
 * Never returns any list of codes or logs plaintext secret codes.
 */
export async function handleStudentLoginByCode(
  rawBody: unknown,
  env: Record<string, string | undefined> = process.env,
  headers?: Record<string, string | string[] | undefined>,
  remoteIp?: string,
  deps: StudentAuthServerDeps = {}
): Promise<StudentAuthServerResponse> {
  if (!checkSameOriginOrCustomHeader(headers)) {
    return { status: 403, body: { ok: false, error: 'Origine non autorisée.' } };
  }

  const fetchFn = deps.fetchFn ?? fetch;
  const now = deps.nowFn ? deps.nowFn() : new Date();
  const nowMs = now.getTime();
  const limiter = deps.rateLimiter ?? defaultRateLimiter;
  const logFailure = deps.logFailureFn ?? defaultLogFailure;
  const https = isHttpsRequest(headers, env);

  const client = resolveClientKeys(headers, remoteIp);
  const setCookies: string[] = [];
  if (client.newBrowserCookie) {
    setCookies.push(buildCookieString(BROWSER_ID_COOKIE_NAME, client.browserId, 30 * 86400, https));
  }

  // Check lockout BEFORE inspecting the code
  const ipLock = limiter.isLocked(client.ipKey, nowMs);
  const brLock = limiter.isLocked(client.browserKey, nowMs);
  if (ipLock.locked || brLock.locked) {
    logFailure({
      event: 'student_login_failed',
      timestamp: now.toISOString(),
      ip: client.ip,
      browserKey: client.browserKey,
      codeHashPrefix: 'blocked',
      attempts: MAX_FAILED_LOGIN_ATTEMPTS,
      locked: true,
      reason: 'lockout_active',
    });
    return {
      status: 429,
      body: {
        ok: false,
        error: STUDENT_AUTH_MESSAGES.locked,
        retryAfterSeconds: Math.max(ipLock.retryAfterSeconds, brLock.retryAfterSeconds),
      },
      setCookies,
    };
  }

  const body =
    rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody)
      ? (rawBody as Record<string, unknown>)
      : {};
  const rawCode = body.codeSecret;
  if (typeof rawCode !== 'string') {
    return {
      status: 400,
      body: { ok: false, error: STUDENT_AUTH_MESSAGES.empty },
      setCookies,
    };
  }

  const normalized = normalizeSecretCode(rawCode);
  if (!normalized) {
    return {
      status: 400,
      body: { ok: false, error: STUDENT_AUTH_MESSAGES.empty },
      setCookies,
    };
  }

  const codeHash = hashSecretCode(normalized);
  const codeHashPrefix = codeHash.slice(0, 8);
  const projectId = resolveFirebaseProjectId(env);
  const getSa = deps.getServiceAccountTokenFn ?? getServiceAccountToken;
  const saToken = await getSa(env, fetchFn, now);

  let matchedEleveId: string | null = null;
  let profile: {
    id: string;
    nom: string;
    prenom: string;
    classe: string;
    groupe: string;
    avatar: string;
    photo_URL?: string;
  } | null = null;

  try {
    if (saToken) {
      const authMatch = await queryStudentAuthByHash(projectId, codeHash, saToken, fetchFn);
      if (authMatch) {
        matchedEleveId = authMatch.eleveId;
        profile = await fetchStudentProfileById(projectId, matchedEleveId, saToken, fetchFn);
      }
    }

    // Legacy fallback: match existing students.codeEleve on the server & sync student_auth hash
    if (!profile) {
      const legacy = await queryLegacyStudentByCode(projectId, rawCode, normalized, saToken, fetchFn);
      if (legacy) {
        matchedEleveId = legacy.eleveId;
        profile = {
          id: legacy.eleveId,
          nom: readStr(legacy.fields, 'nom'),
          prenom: readStr(legacy.fields, 'prenom'),
          classe: readStr(legacy.fields, 'classe') || '1APIC',
          groupe: readStr(legacy.fields, 'groupe') || 'Groupe A',
          avatar: readStr(legacy.fields, 'avatar') || 'garcon',
          photo_URL: readStr(legacy.fields, 'photo_URL') || undefined,
        };
        if (saToken) {
          void upsertStudentAuthDoc(
            projectId,
            legacy.eleveId,
            codeHash,
            saToken,
            now.toISOString(),
            fetchFn
          ).catch(() => {});
        }
      }
    }
  } catch {
    return {
      status: 503,
      body: { ok: false, error: STUDENT_AUTH_MESSAGES.serviceUnavailable },
      setCookies,
    };
  }

  if (!matchedEleveId || !profile) {
    const ipFail = limiter.recordFailure(client.ipKey, nowMs);
    const brFail = limiter.recordFailure(client.browserKey, nowMs);
    const isNowLocked = ipFail.locked || brFail.locked;
    const attempts = Math.max(ipFail.failures, brFail.failures);

    logFailure({
      event: 'student_login_failed',
      timestamp: now.toISOString(),
      ip: client.ip,
      browserKey: client.browserKey,
      codeHashPrefix,
      attempts,
      locked: isNowLocked,
      reason: 'invalid_code',
    });

    if (isNowLocked) {
      return {
        status: 429,
        body: {
          ok: false,
          error: STUDENT_AUTH_MESSAGES.locked,
          retryAfterSeconds: Math.max(ipFail.retryAfterSeconds, brFail.retryAfterSeconds),
        },
        setCookies,
      };
    }

    return {
      status: 401,
      body: { ok: false, error: STUDENT_AUTH_MESSAGES.incorrect },
      setCookies,
    };
  }

  // Success: reset failure counters and issue signed session cookie
  limiter.reset(client.ipKey);
  limiter.reset(client.browserKey);

  const nowSec = Math.floor(nowMs / 1000);
  const sessionToken = createStudentSessionToken(
    {
      eleveId: matchedEleveId,
      classe: profile.classe,
      iat: nowSec,
      exp: nowSec + SESSION_TTL_SECONDS,
    },
    env
  );
  setCookies.push(buildCookieString(SESSION_COOKIE_NAME, sessionToken, SESSION_TTL_SECONDS, https));

  return {
    status: 200,
    body: {
      ok: true,
      student: profile,
    },
    setCookies,
  };
}

/**
 * POST /api/auth/eleve/sync-code (Prof-only)
 * Hashes and stores unique student secret codes into server-protected `student_auth/{eleveId}`.
 */
export async function handleSyncStudentAuthCode(
  rawBody: unknown,
  env: Record<string, string | undefined> = process.env,
  headers?: Record<string, string | string[] | undefined>,
  deps: StudentAuthServerDeps = {}
): Promise<StudentAuthServerResponse> {
  const authHeader = getHeader(headers, 'authorization').trim();
  const idToken = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';
  if (!idToken) {
    return { status: 401, body: { ok: false, error: 'Authentification professeur requise.' } };
  }

  const projectId = resolveFirebaseProjectId(env);
  const fetchFn = deps.fetchFn ?? fetch;
  const now = deps.nowFn ? deps.nowFn() : new Date();
  const verifyFn = deps.verifyIdTokenFn ?? verifyFirebaseIdToken;
  const verified = await verifyFn(idToken, projectId, { fetchFn, nowFn: () => now });
  if (!verified?.uid) {
    return { status: 401, body: { ok: false, error: 'Jeton professeur invalide.' } };
  }

  const allowedEmails = parseAllowedProfEmails(env);
  if (allowedEmails.size > 0 && (!verified.email || !allowedEmails.has(verified.email.toLowerCase()))) {
    return { status: 403, body: { ok: false, error: 'Accès réservé au professeur autorisé.' } };
  }

  const getSa = deps.getServiceAccountTokenFn ?? getServiceAccountToken;
  const saToken = await getSa(env, fetchFn, now);
  if (!saToken) {
    return { status: 503, body: { ok: false, error: 'Compte de service serveur non configuré.' } };
  }

  const body =
    rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody)
      ? (rawBody as Record<string, unknown>)
      : {};
  const isBatch = Array.isArray(body.items);
  const rawItems = isBatch
    ? (body.items as unknown[])
    : [{ eleveId: body.eleveId ?? body.studentId, codeSecret: body.codeSecret }];

  const synced: string[] = [];
  const skippedDuplicates: string[] = [];
  const seenHashes = new Map<string, string>();
  for (const item of rawItems) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const rawId = rec.eleveId ?? rec.studentId;
    const eleveId = typeof rawId === 'string' ? rawId.trim() : '';
    const normalized = normalizeSecretCode(rec.codeSecret);
    if (!eleveId || !/^[a-zA-Z0-9_-]{1,128}$/.test(eleveId) || !normalized) continue;

    const codeHash = hashSecretCode(normalized);
    const localOwner = seenHashes.get(codeHash);
    if (localOwner && localOwner !== eleveId) {
      if (!isBatch) {
        return {
          status: 409,
          body: { ok: false, error: 'Doublon détecté : ce code secret est déjà attribué à un autre élève.' },
        };
      }
      skippedDuplicates.push(eleveId);
      continue;
    }

    const existing = await queryStudentAuthByHash(projectId, codeHash, saToken, fetchFn);
    if (existing && existing.eleveId !== eleveId) {
      if (!isBatch) {
        return {
          status: 409,
          body: { ok: false, error: 'Doublon détecté : ce code secret est déjà attribué à un autre élève.' },
        };
      }
      skippedDuplicates.push(eleveId);
      continue;
    }

    const ok = await upsertStudentAuthDoc(
      projectId,
      eleveId,
      codeHash,
      saToken,
      now.toISOString(),
      fetchFn
    );
    if (ok) {
      seenHashes.set(codeHash, eleveId);
      synced.push(eleveId);
    }
  }

  return {
    status: 200,
    body: {
      ok: true,
      syncedCount: synced.length,
      ...(skippedDuplicates.length > 0 ? { skippedDuplicates: skippedDuplicates.length } : {}),
    },
  };
}

/**
 * POST /api/auth/eleve/logout
 * Clears the signed HttpOnly student session cookie.
 */
export function handleStudentLogoutCookie(
  headers?: Record<string, string | string[] | undefined>,
  env: Record<string, string | undefined> = process.env
): StudentAuthServerResponse {
  const https = isHttpsRequest(headers, env);
  return {
    status: 200,
    body: { ok: true },
    setCookies: [buildCookieString(SESSION_COOKIE_NAME, '', 0, https)],
  };
}
