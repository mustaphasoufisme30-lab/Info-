import crypto from 'node:crypto';
import {
  parseCookieHeader,
  resolveFirebaseProjectId,
  type AssistantServerDeps,
} from './assistantServer';
import {
  LOGIN_LOCKOUT_DURATION_MS,
  MAX_FAILED_LOGIN_ATTEMPTS,
  STUDENT_AUTH_MESSAGES,
  createLoginRateLimiter,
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

export interface StudentAuthLogEntry {
  event: 'student_login_attempt' | 'student_login_failed';
  timestamp: string;
  ip: string;
  browserKey: string;
  codeMasked: string;
  found: boolean;
  attempts?: number;
  locked?: boolean;
  reason?: string;
}

export interface StudentAuthServerDeps {
  fetchFn?: typeof fetch;
  nowFn?: () => Date;
  rateLimiter?: LoginRateLimiter;
  logFn?: (message: string, entry: StudentAuthLogEntry) => void;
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

export function normalizeCodeForStudents(raw: string): {
  codeNormalise: string;
  compactCode: string;
} {
  const codeNormalise = raw.trim().toUpperCase();
  const compactCode = codeNormalise.replace(/[\s-]+/g, '');
  return { codeNormalise, compactCode };
}

function maskCodeForLog(codeNormalise: string): string {
  if (!codeNormalise) return '****';
  const lastDash = codeNormalise.lastIndexOf('-');
  if (lastDash > 0 && codeNormalise.length - lastDash > 2) {
    return `${codeNormalise.slice(0, lastDash + 1)}****`;
  }
  if (codeNormalise.length <= 4) {
    return '****';
  }
  return `${codeNormalise.slice(0, codeNormalise.length - 4)}****`;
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
  if (!origin) return true;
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

/**
 * Direct plaintext lookup in the `students` collection.
 * Queries `CodeEleve` first, then `codeEleve` (existing live records in `students`),
 * first with `codeNormalise`, then without dashes/spaces, and finally via a
 * server-side normalized scan over `students` if needed.
 */
async function findStudentInStudentsCollection(
  projectId: string,
  codeNormalise: string,
  compactCode: string,
  saToken: string | null,
  fetchFn: typeof fetch
): Promise<{ id: string; fields: Record<string, FirestoreFieldValue> } | null> {
  const queryHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
  if (saToken) queryHeaders.Authorization = `Bearer ${saToken}`;

  const valueCandidates = Array.from(new Set([codeNormalise, compactCode].filter(Boolean)));
  const fieldCandidates = ['CodeEleve', 'codeEleve'] as const;

  for (const value of valueCandidates) {
    for (const fieldPath of fieldCandidates) {
      const res = await fetchFn(`${firestoreDocBase(projectId)}:runQuery`, {
        method: 'POST',
        headers: queryHeaders,
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: 'students' }],
            where: {
              fieldFilter: {
                field: { fieldPath },
                op: 'EQUAL',
                value: { stringValue: value },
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
        const id = extractDocId(doc.name);
        if (id) return { id, fields: doc.fields };
      }
    }
  }

  // Fallback scan inside `students` comparing without spaces or dashes
  const getHeaders: Record<string, string> = {};
  if (saToken) getHeaders.Authorization = `Bearer ${saToken}`;
  let pageToken = '';
  for (let page = 0; page < 5; page++) {
    const qs = pageToken
      ? `?pageSize=300&pageToken=${encodeURIComponent(pageToken)}`
      : '?pageSize=300';
    const res = await fetchFn(`${firestoreDocBase(projectId)}/students${qs}`, {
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
      const storedCode = readStr(doc.fields, 'CodeEleve') || readStr(doc.fields, 'codeEleve');
      if (storedCode && normalizeCodeForStudents(storedCode).compactCode === compactCode) {
        const id = extractDocId(doc.name);
        if (id) return { id, fields: doc.fields };
      }
    }
    if (!json.nextPageToken) break;
    pageToken = json.nextPageToken;
  }

  return null;
}

function defaultLog(message: string, _entry: StudentAuthLogEntry): void {
  console.log(message);
}

/**
 * POST /api/auth/eleve/login-by-code
 * Authenticates a student directly against collection `students` (`CodeEleve` / `codeEleve`).
 * No hashing, no extra auth collection lookup. Enforces 3-try / 5-min anti-brute-force lockout.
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
  const logFn = deps.logFn ?? defaultLog;
  const https = isHttpsRequest(headers, env);

  const client = resolveClientKeys(headers, remoteIp);
  const setCookies: string[] = [];
  if (client.newBrowserCookie) {
    setCookies.push(buildCookieString(BROWSER_ID_COOKIE_NAME, client.browserId, 30 * 86400, https));
  }

  // Anti-brute-force check BEFORE querying Firestore
  const ipLock = limiter.isLocked(client.ipKey, nowMs);
  const brLock = limiter.isLocked(client.browserKey, nowMs);
  if (ipLock.locked || brLock.locked) {
    logFn(
      '[login-by-code] Connexion bloquée (trop de tentatives). Recherche dans students / CodeEleve : non exécutée',
      {
        event: 'student_login_failed',
        timestamp: now.toISOString(),
        ip: client.ip,
        browserKey: client.browserKey,
        codeMasked: '****',
        found: false,
        attempts: MAX_FAILED_LOGIN_ATTEMPTS,
        locked: true,
        reason: 'lockout_active',
      }
    );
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
  const rawInput = body.CodeEleve ?? body.codeEleve ?? body.codeSecret;
  if (typeof rawInput !== 'string') {
    return {
      status: 400,
      body: { ok: false, error: STUDENT_AUTH_MESSAGES.empty },
      setCookies,
    };
  }

  const { codeNormalise, compactCode } = normalizeCodeForStudents(rawInput);
  if (!codeNormalise) {
    return {
      status: 400,
      body: { ok: false, error: STUDENT_AUTH_MESSAGES.empty },
      setCookies,
    };
  }

  const codeMasked = maskCodeForLog(codeNormalise);
  const projectId = resolveFirebaseProjectId(env);
  const getSa = deps.getServiceAccountTokenFn ?? getServiceAccountToken;
  const saToken = await getSa(env, fetchFn, now);

  let matched: { id: string; fields: Record<string, FirestoreFieldValue> } | null = null;
  try {
    matched = await findStudentInStudentsCollection(
      projectId,
      codeNormalise,
      compactCode,
      saToken,
      fetchFn
    );
  } catch {
    return {
      status: 503,
      body: { ok: false, error: STUDENT_AUTH_MESSAGES.serviceUnavailable },
      setCookies,
    };
  }

  const found = Boolean(matched);
  if (!matched) {
    const ipFail = limiter.recordFailure(client.ipKey, nowMs);
    const brFail = limiter.recordFailure(client.browserKey, nowMs);
    const isNowLocked = ipFail.locked || brFail.locked;
    const attempts = Math.max(ipFail.failures, brFail.failures);

    logFn(
      `[login-by-code] Code reçu : ${codeMasked}, Recherche dans students / CodeEleve : non trouvé`,
      {
        event: 'student_login_failed',
        timestamp: now.toISOString(),
        ip: client.ip,
        browserKey: client.browserKey,
        codeMasked,
        found: false,
        attempts,
        locked: isNowLocked,
        reason: 'invalid_code',
      }
    );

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

  logFn(
    `[login-by-code] Code reçu : ${codeMasked}, Recherche dans students / CodeEleve : trouvé`,
    {
      event: 'student_login_attempt',
      timestamp: now.toISOString(),
      ip: client.ip,
      browserKey: client.browserKey,
      codeMasked,
      found: true,
    }
  );

  // Success: reset failure counters and issue signed session cookie
  limiter.reset(client.ipKey);
  limiter.reset(client.browserKey);

  const profile = {
    id: matched.id,
    nom: readStr(matched.fields, 'nom') || readStr(matched.fields, 'Nom'),
    prenom: readStr(matched.fields, 'prenom') || readStr(matched.fields, 'Prenom'),
    nomArabe: readStr(matched.fields, 'nomArabe') || undefined,
    prenomArabe: readStr(matched.fields, 'prenomArabe') || undefined,
    classe: readStr(matched.fields, 'classe') || readStr(matched.fields, 'Classe') || '1APIC',
    groupe: readStr(matched.fields, 'groupe') || readStr(matched.fields, 'Groupe') || 'Groupe A',
    avatar: readStr(matched.fields, 'avatar') || 'garcon',
    photo_URL: readStr(matched.fields, 'photo_URL') || undefined,
  };

  const nowSec = Math.floor(nowMs / 1000);
  const sessionToken = createStudentSessionToken(
    {
      eleveId: matched.id,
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
