import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import {
  buildAssistantInteractionInput,
  buildAssistantSystemInstruction,
  normalizeAssistantLang,
  sanitizeAssistantHistory,
  validateAssistantMessage,
} from './assistantLogic';
import {
  computeStudentQuotaState,
  createProfQuotaState,
  DEFAULT_AI_DAILY_QUOTA,
  formatQuotaExhaustedText,
  getCasablancaDateKey,
  parseOptionalDailyQuotaLimit,
  type AssistantQuotaInfo,
} from './assistantQuota';
import type { AppLang } from './i18n';

export const ASSISTANT_MODELS = ['gemini-3.5-flash-lite', 'gemini-4-hydrogen'] as const;

const SESSION_COOKIE_NAME = 'robotix_ai_session';
const QUOTA_COOKIE_NAME = 'robotix_ai_quota_state';
const MAX_CAS_RETRIES = 5;
const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

export interface AssistantServerResult {
  status: number;
  body:
    | { reply: string; quota?: AssistantQuotaInfo }
    | { ok: true; quota: AssistantQuotaInfo }
    | { error: string; quota?: AssistantQuotaInfo; quotaExhausted?: boolean };
  setCookies?: string[];
}

export interface AssistantServerDeps {
  fetchFn?: typeof fetch;
  nowFn?: () => Date;
  createAiClient?: (apiKey: string) => {
    interactions: {
      create: (params: Record<string, unknown>) => Promise<unknown>;
    };
    models: {
      generateContent: (params: Record<string, unknown>) => Promise<{ text?: string }>;
    };
  };
  verifyFirebaseIdTokenFn?: (
    token: string,
    projectId: string,
    deps: AssistantServerDeps
  ) => Promise<{ uid: string; email?: string } | null>;
}

interface SignedSessionPayload {
  studentId: string;
  codeHash: string;
  exp: number;
}

interface SignedQuotaCookieEntry {
  d: string;
  u: number;
  l?: string | null;
  s?: boolean;
}

interface SignedQuotaCookiePayload {
  students?: Record<string, SignedQuotaCookieEntry>;
  guest?: SignedQuotaCookieEntry;
}

interface FirestoreDocumentRaw {
  name?: string;
  updateTime?: string;
  fields?: Record<string, Record<string, unknown>>;
}

interface MemoryQuotaEntry {
  dateKey: string;
  used: number;
  lastUsedAt: string | null;
  synced: boolean;
}

// Authoritative fallback store used ONLY when Firestore write is rejected with 403
// (e.g. before FIREBASE_SERVICE_ACCOUNT_JSON or deployed rules are configured).
const memoryStudentQuotaStore = new Map<string, MemoryQuotaEntry>();
const memoryGuestQuotaStore = new Map<string, MemoryQuotaEntry>();

let cachedGoogleCerts: { certs: Record<string, string>; expiresAt: number } | null = null;
let cachedSaToken: { token: string; expiresAt: number; clientEmail: string } | null = null;

export function clearAssistantServerMemoryForTests(): void {
  memoryStudentQuotaStore.clear();
  memoryGuestQuotaStore.clear();
  cachedGoogleCerts = null;
  cachedSaToken = null;
}

export function resolveServerGeminiApiKey(
  env: Record<string, string | undefined> = process.env
): string {
  return (
    env.GEMINI_API_KEY ||
    env.VITE_GEMINI_API_KEY ||
    env.VITE_API_KEY ||
    env.API_KEY ||
    ''
  ).trim();
}

export function resolveFirebaseProjectId(
  env: Record<string, string | undefined> = process.env
): string {
  return (
    env.FIREBASE_PROJECT_ID ||
    env.VITE_FIREBASE_PROJECT_ID ||
    env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
    env.GCLOUD_PROJECT ||
    'info-f6979'
  ).trim();
}

function deriveSigningSecret(env: Record<string, string | undefined>): Buffer {
  const material =
    env.ASSISTANT_SESSION_SECRET ||
    env.FIREBASE_SERVICE_ACCOUNT_JSON ||
    env.GEMINI_API_KEY ||
    env.VITE_GEMINI_API_KEY ||
    EPHEMERAL_FALLBACK_SECRET;
  return crypto.createHash('sha256').update(`robotix-ai:${material}`).digest();
}

function signPayload(payload: unknown, env: Record<string, string | undefined>): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', deriveSigningSecret(env))
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySignedPayload<T>(
  token: string | undefined | null,
  env: Record<string, string | undefined>
): T | null {
  if (!token || typeof token !== 'string') return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  const expected = crypto
    .createHmac('sha256', deriveSigningSecret(env))
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    return JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as T;
  } catch {
    return null;
  }
}

export function parseCookieHeader(cookieHeader: string | undefined | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = decodeURIComponent(part.slice(0, idx).trim());
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    out[key] = val;
  }
  return out;
}

function getHeader(
  headers: Record<string, string | string[] | undefined> | undefined,
  name: string
): string {
  if (!headers) return '';
  const target = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === target) {
      return Array.isArray(v) ? v.join('; ') : v ?? '';
    }
  }
  return '';
}

function shouldUseSecureCookie(
  headers: Record<string, string | string[] | undefined> | undefined,
  env: Record<string, string | undefined>
): boolean {
  const proto = getHeader(headers, 'x-forwarded-proto').toLowerCase();
  if (proto === 'https') return true;
  if (env.VERCEL === '1') return true;
  return false;
}

function buildCookieString(
  name: string,
  value: string,
  maxAgeSeconds: number,
  secure: boolean
): string {
  const parts = [
    `${encodeURIComponent(name)}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.max(0, Math.floor(maxAgeSeconds))}`,
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

function hashCodeForSession(code: string): string {
  return crypto.createHash('sha256').update(code.trim().toUpperCase()).digest('hex').slice(0, 24);
}

export function parseAssistantRequestBody(rawBody: unknown): Record<string, unknown> {
  if (typeof rawBody === 'string') {
    try {
      const parsed = JSON.parse(rawBody);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  if (rawBody && typeof rawBody === 'object') {
    return rawBody as Record<string, unknown>;
  }
  return {};
}

function readFirestoreString(
  fields: Record<string, Record<string, unknown>> | undefined,
  key: string
): string {
  const val = fields?.[key]?.stringValue;
  return typeof val === 'string' ? val : '';
}

function readFirestoreNumber(
  fields: Record<string, Record<string, unknown>> | undefined,
  key: string
): number | undefined {
  const field = fields?.[key];
  if (!field) return undefined;
  if (field.integerValue !== undefined) {
    const n = Number(field.integerValue);
    return Number.isFinite(n) ? n : undefined;
  }
  if (typeof field.doubleValue === 'number' && Number.isFinite(field.doubleValue)) {
    return field.doubleValue;
  }
  return undefined;
}

async function getServiceAccountAccessToken(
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
    cachedSaToken &&
    cachedSaToken.clientEmail === clientEmail &&
    cachedSaToken.expiresAt > nowSec + 60
  ) {
    return cachedSaToken.token;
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

  cachedSaToken = {
    clientEmail,
    token: json.access_token,
    expiresAt: nowSec + Math.max(300, Number(json.expires_in ?? 3600)),
  };
  return json.access_token;
}

export async function verifyFirebaseIdToken(
  token: string,
  projectId: string,
  deps: AssistantServerDeps = {}
): Promise<{ uid: string; email?: string } | null> {
  const fetchFn = deps.fetchFn ?? fetch;
  const nowSec = Math.floor((deps.nowFn ? deps.nowFn() : new Date()).getTime() / 1000);
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  let header: { alg?: string; kid?: string };
  let payload: {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
    firebase?: { sign_in_provider?: string };
  };

  try {
    header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
  } catch {
    return null;
  }

  if (header.alg !== 'RS256' || !header.kid) return null;
  if (payload.aud !== projectId) return null;
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) return null;
  if (!payload.sub || typeof payload.sub !== 'string') return null;
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
  if (payload.firebase?.sign_in_provider === 'anonymous') return null;

  if (!cachedGoogleCerts || cachedGoogleCerts.expiresAt <= nowSec) {
    const certRes = await fetchFn(
      'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
    );
    if (!certRes.ok) return null;
    const cc = certRes.headers.get('cache-control') || '';
    const match = cc.match(/max-age=(\d+)/i);
    const maxAge = match ? Number(match[1]) : 3600;
    const certs = (await certRes.json()) as Record<string, string>;
    cachedGoogleCerts = { certs, expiresAt: nowSec + maxAge };
  }

  const cert = cachedGoogleCerts.certs[header.kid];
  if (!cert) return null;

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${parts[0]}.${parts[1]}`);
  const validSig = verifier.verify(cert, parts[2], 'base64url');
  if (!validSig) return null;

  return {
    uid: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : undefined,
  };
}

function firestoreDocBase(projectId: string): string {
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/(default)/documents`;
}

async function fetchSchoolDailyLimit(
  projectId: string,
  authToken: string | null,
  fetchFn: typeof fetch
): Promise<number> {
  const headers: Record<string, string> = {};
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  try {
    const base = firestoreDocBase(projectId);
    const res = await fetchFn(`${base}/schools/ecole_principale`, { headers });
    if (res.ok) {
      const doc = (await res.json()) as FirestoreDocumentRaw;
      const parsed = parseOptionalDailyQuotaLimit(
        readFirestoreNumber(doc.fields, 'assistantDailyLimit')
      );
      if (parsed !== undefined) return parsed;
    }
    const listRes = await fetchFn(`${base}/schools?pageSize=1`, { headers });
    if (listRes.ok) {
      const listJson = (await listRes.json()) as { documents?: FirestoreDocumentRaw[] };
      const first = listJson.documents?.[0];
      const parsed = parseOptionalDailyQuotaLimit(
        readFirestoreNumber(first?.fields, 'assistantDailyLimit')
      );
      if (parsed !== undefined) return parsed;
    }
  } catch {
    // Fallback to default daily quota if school config cannot be read
  }
  return DEFAULT_AI_DAILY_QUOTA;
}

async function fetchStudentDoc(
  projectId: string,
  studentId: string,
  authToken: string | null,
  fetchFn: typeof fetch
): Promise<{ status: number; doc: FirestoreDocumentRaw | null }> {
  const headers: Record<string, string> = {};
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  const res = await fetchFn(
    `${firestoreDocBase(projectId)}/students/${encodeURIComponent(studentId)}`,
    { headers }
  );
  if (!res.ok) {
    return { status: res.status, doc: null };
  }
  const doc = (await res.json().catch(() => null)) as FirestoreDocumentRaw | null;
  return { status: 200, doc };
}

function verifyStudentCredentials(
  studentId: string,
  studentDoc: FirestoreDocumentRaw,
  body: Record<string, unknown>,
  sessionCookie: SignedSessionPayload | null
): { ok: true; codeHash: string } | { ok: false; status: number; error: string } {
  if (sessionCookie && sessionCookie.studentId !== studentId) {
    return {
      ok: false,
      status: 403,
      error: "Accès refusé : tu ne peux pas utiliser le quota d'un autre élève.",
    };
  }

  const docCode = readFirestoreString(studentDoc.fields, 'codeEleve').trim().toUpperCase();
  const docNom = readFirestoreString(studentDoc.fields, 'nom').trim().toUpperCase();
  const docPrenom = readFirestoreString(studentDoc.fields, 'prenom').trim().toUpperCase();

  if (docCode) {
    const expectedHash = hashCodeForSession(docCode);
    if (sessionCookie && sessionCookie.codeHash === expectedHash) {
      return { ok: true, codeHash: expectedHash };
    }
    const providedCode =
      typeof body.studentCode === 'string' ? body.studentCode.trim().toUpperCase() : '';
    if (providedCode && providedCode === docCode) {
      return { ok: true, codeHash: expectedHash };
    }
    return {
      ok: false,
      status: 403,
      error: 'Vérification élève requise pour utiliser ton quota personnel.',
    };
  }

  // Fallback for legacy student records without codeEleve yet
  const fallbackHash = hashCodeForSession(`${studentId}:${docNom}:${docPrenom}`);
  if (sessionCookie && sessionCookie.codeHash === fallbackHash) {
    return { ok: true, codeHash: fallbackHash };
  }
  const providedNom =
    typeof body.studentNom === 'string' ? body.studentNom.trim().toUpperCase() : '';
  const providedPrenom =
    typeof body.studentPrenom === 'string' ? body.studentPrenom.trim().toUpperCase() : '';
  if (providedNom && providedPrenom && providedNom === docNom && providedPrenom === docPrenom) {
    return { ok: true, codeHash: fallbackHash };
  }
  return {
    ok: false,
    status: 403,
    error: 'Identité élève non confirmée.',
  };
}

function getReconciledStudentUsed(
  studentId: string,
  docFields: Record<string, Record<string, unknown>> | undefined,
  quotaCookie: SignedQuotaCookiePayload | null,
  todayKey: string
): { used: number; lastUsedAt: string | null } {
  const docDate = readFirestoreString(docFields, 'aiQuotaDate');
  const docUsedRaw = readFirestoreNumber(docFields, 'aiQuotaUsed');
  const docUsed =
    docDate === todayKey && docUsedRaw !== undefined ? Math.max(0, Math.floor(docUsedRaw)) : 0;
  const docLast = readFirestoreString(docFields, 'aiLastUsedAt') || null;

  const mem = memoryStudentQuotaStore.get(studentId);
  const memUsed =
    mem && mem.dateKey === todayKey && !mem.synced ? mem.used : 0;
  const memLast =
    mem && mem.dateKey === todayKey && !mem.synced ? mem.lastUsedAt : null;

  const ck = quotaCookie?.students?.[studentId];
  const ckUsed =
    ck && ck.d === todayKey && ck.s === false ? Math.max(0, Math.floor(ck.u)) : 0;
  const ckLast = ck && ck.d === todayKey && ck.s === false ? ck.l ?? null : null;

  const used = Math.max(docUsed, memUsed, ckUsed);
  const lastUsedAt = ckLast || memLast || docLast;
  return { used, lastUsedAt };
}

async function commitStudentQuotaFields(
  projectId: string,
  studentId: string,
  authToken: string | null,
  fetchFn: typeof fetch,
  fields: {
    dateKey: string;
    used: number;
    lastUsedAt: string | null;
    firebaseUid: string;
  },
  expectedUpdateTime?: string
): Promise<{ status: number; committed: boolean }> {
  const docName = `projects/${projectId}/databases/(default)/documents/students/${studentId}`;
  const writePayload: Record<string, unknown> = {
    updateMask: {
      fieldPaths: ['aiQuotaDate', 'aiQuotaUsed', 'aiLastUsedAt', 'firebaseUid'],
    },
    update: {
      name: docName,
      fields: {
        aiQuotaDate: { stringValue: fields.dateKey },
        aiQuotaUsed: { integerValue: String(Math.max(0, Math.floor(fields.used))) },
        aiLastUsedAt: { stringValue: fields.lastUsedAt ?? '' },
        firebaseUid: { stringValue: fields.firebaseUid },
      },
    },
  };
  if (expectedUpdateTime) {
    writePayload.currentDocument = { updateTime: expectedUpdateTime };
  }

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  const res = await fetchFn(`${firestoreDocBase(projectId)}:commit`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ writes: [writePayload] }),
  });

  return { status: res.status, committed: res.ok };
}

function isModelUnavailableError(message: string): boolean {
  return /404|NOT_FOUND|not found|is not supported|unsupported model/i.test(message);
}

function extractTextFromInteraction(interaction: {
  output_text?: string;
  steps?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }>;
}): string {
  const direct = interaction.output_text?.trim();
  if (direct) return direct;
  if (!Array.isArray(interaction.steps)) return '';
  for (let i = interaction.steps.length - 1; i >= 0; i -= 1) {
    const step = interaction.steps[i];
    if (step?.type === 'model_output' && Array.isArray(step.content)) {
      const joined = step.content
        .filter((part) => part?.type === 'text' && typeof part.text === 'string')
        .map((part) => part.text ?? '')
        .join('')
        .trim();
      if (joined) return joined;
    }
  }
  return '';
}

export function mapAssistantUpstreamError(rawMsg: string): {
  status: number;
  error: string;
} {
  if (/429|RESOURCE_EXHAUSTED/i.test(rawMsg)) {
    return {
      status: 429,
      error:
        "Le quota de requêtes de l'assistant IA est temporairement atteint. Réessaie dans quelques instants.",
    };
  }
  if (/401|403|API_KEY_INVALID|PERMISSION_DENIED/i.test(rawMsg)) {
    return {
      status: 502,
      error:
        'Erreur de configuration de la clé API Gemini (vérifie GEMINI_API_KEY ou VITE_GEMINI_API_KEY dans les paramètres).',
    };
  }
  return {
    status: 502,
    error: "Impossible de joindre l'assistant IA pour le moment. Réessaie.",
  };
}

function getGuestClientKey(headers: Record<string, string | string[] | undefined>): string {
  const fwd = getHeader(headers, 'x-forwarded-for').split(',')[0]?.trim();
  const ua = getHeader(headers, 'user-agent').slice(0, 80);
  return crypto.createHash('sha256').update(`${fwd || 'local'}|${ua}`).digest('hex').slice(0, 20);
}

export async function handleAssistantChatRequest(
  rawBody: unknown,
  env: Record<string, string | undefined> = process.env,
  headers: Record<string, string | string[] | undefined> = {},
  deps: AssistantServerDeps = {}
): Promise<AssistantServerResult> {
  const fetchFn = deps.fetchFn ?? fetch;
  const nowFn = deps.nowFn ?? (() => new Date());
  const now = nowFn();
  const todayKey = getCasablancaDateKey(now);
  const projectId = resolveFirebaseProjectId(env);
  const secureCookie = shouldUseSecureCookie(headers, env);

  const cookies = parseCookieHeader(getHeader(headers, 'cookie'));
  const sessionCookie = verifySignedPayload<SignedSessionPayload>(
    cookies[SESSION_COOKIE_NAME],
    env
  );
  const quotaCookie =
    verifySignedPayload<SignedQuotaCookiePayload>(cookies[QUOTA_COOKIE_NAME], env) ?? {};

  const body = parseAssistantRequestBody(rawBody);
  const action = typeof body.action === 'string' ? body.action.trim().toLowerCase() : 'chat';
  const lang: AppLang = normalizeAssistantLang(body.lang);

  // Handle explicit student logout: clear student binding cookie while keeping device quota tracker
  if (action === 'logout') {
    return {
      status: 200,
      body: {
        ok: true,
        quota: computeStudentQuotaState(undefined, DEFAULT_AI_DAILY_QUOTA, now, 'guest'),
      },
      setCookies: [buildCookieString(SESSION_COOKIE_NAME, '', 0, secureCookie)],
    };
  }

  // Check if Prof Firebase ID Token is provided
  const authHeader = getHeader(headers, 'authorization');
  const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
  const idToken = bearerMatch?.[1]?.trim() ?? '';
  let verifiedProf: { uid: string; email?: string } | null = null;
  if (idToken) {
    const verifyFn = deps.verifyFirebaseIdTokenFn ?? verifyFirebaseIdToken;
    verifiedProf = await verifyFn(idToken, projectId, deps);
    if (!verifiedProf) {
      return {
        status: 401,
        body: { error: 'Session Professeur expirée ou invalide. Reconnecte-toi.' },
      };
    }
  }

  const rawStudentId =
    typeof body.studentId === 'string' && body.studentId.trim() ? body.studentId.trim() : '';

  if (action === 'admin-reset') {
    if (!verifiedProf) {
      return {
        status: 403,
        body: { error: 'Action réservée au Professeur connecté.' },
      };
    }
    if (rawStudentId) {
      memoryStudentQuotaStore.delete(rawStudentId);
    }
    return {
      status: 200,
      body: { ok: true, quota: createProfQuotaState(now) },
    };
  }

  if (verifiedProf && !rawStudentId) {
    const profQuota = createProfQuotaState(now);
    if (action === 'quota') {
      return { status: 200, body: { ok: true, quota: profQuota } };
    }
    const validation = validateAssistantMessage(body.message);
    if (!validation.ok) {
      return { status: 400, body: { error: validation.error, quota: profQuota } };
    }
    const aiReply = await runGeminiAssistant(validation.message, body.history, lang, env, deps);
    if (!aiReply.ok) {
      return { status: aiReply.status, body: { error: aiReply.error, quota: profQuota } };
    }
    return { status: 200, body: { reply: aiReply.reply, quota: profQuota } };
  }

  const saToken = await getServiceAccountAccessToken(env, fetchFn, now);
  const schoolLimit = await fetchSchoolDailyLimit(projectId, saToken, fetchFn);

  // STUDENT QUOTA FLOW (Connected Student identified by Firebase ID)
  if (rawStudentId) {
    const studentFetch = await fetchStudentDoc(projectId, rawStudentId, saToken, fetchFn);
    if (studentFetch.status === 404 || !studentFetch.doc) {
      return {
        status: 404,
        body: { error: 'Compte élève introuvable dans Firestore.' },
      };
    }

    const authCheck = verifyStudentCredentials(rawStudentId, studentFetch.doc, body, sessionCookie);
    if (!authCheck.ok) {
      return {
        status: authCheck.status,
        body: { error: authCheck.error },
      };
    }

    const nextSessionCookieVal = signPayload(
      {
        studentId: rawStudentId,
        codeHash: authCheck.codeHash,
        exp: Math.floor(now.getTime() / 1000) + 30 * 24 * 60 * 60,
      } satisfies SignedSessionPayload,
      env
    );
    const setCookies: string[] = [
      buildCookieString(SESSION_COOKIE_NAME, nextSessionCookieVal, 30 * 24 * 60 * 60, secureCookie),
    ];

    const reconciledInitial = getReconciledStudentUsed(
      rawStudentId,
      studentFetch.doc.fields,
      quotaCookie,
      todayKey
    );
    const studentLimitOverride = readFirestoreNumber(studentFetch.doc.fields, 'aiQuotaLimit');
    const initialQuota = computeStudentQuotaState(
      {
        aiQuotaDate: todayKey,
        aiQuotaUsed: reconciledInitial.used,
        aiQuotaLimit: studentLimitOverride,
        aiLastUsedAt: reconciledInitial.lastUsedAt,
      },
      schoolLimit,
      now,
      'student'
    );

    if (action === 'quota') {
      return {
        status: 200,
        body: { ok: true, quota: initialQuota },
        setCookies,
      };
    }

    // Validate message BEFORE touching quota (empty message never consumes credit!)
    const validation = validateAssistantMessage(body.message);
    if (!validation.ok) {
      return {
        status: 400,
        body: { error: validation.error, quota: initialQuota },
        setCookies,
      };
    }

    // Atomic Reserve with CAS loop
    let reserved = false;
    let firestorePersisted = false;
    let previousUsed = reconciledInitial.used;
    let previousLastUsed = reconciledInitial.lastUsedAt;
    let reservedQuota = initialQuota;
    let activeDoc = studentFetch.doc;

    for (let attempt = 0; attempt < MAX_CAS_RETRIES; attempt += 1) {
      if (attempt > 0) {
        const refetch = await fetchStudentDoc(projectId, rawStudentId, saToken, fetchFn);
        if (!refetch.doc) break;
        activeDoc = refetch.doc;
      }

      const currentReconciled = getReconciledStudentUsed(
        rawStudentId,
        activeDoc.fields,
        quotaCookie,
        todayKey
      );
      const limitOverride = readFirestoreNumber(activeDoc.fields, 'aiQuotaLimit');
      const currentQuota = computeStudentQuotaState(
        {
          aiQuotaDate: todayKey,
          aiQuotaUsed: currentReconciled.used,
          aiQuotaLimit: limitOverride,
          aiLastUsedAt: currentReconciled.lastUsedAt,
        },
        schoolLimit,
        now,
        'student'
      );

      if (currentQuota.exhausted) {
        return {
          status: 429,
          body: {
            error: formatQuotaExhaustedText(currentQuota.limit, lang),
            quota: currentQuota,
            quotaExhausted: true,
          },
          setCookies,
        };
      }

      previousUsed = currentReconciled.used;
      previousLastUsed = currentReconciled.lastUsedAt;
      const nextUsed = previousUsed + 1;
      const nowIso = now.toISOString();
      const firebaseUid = readFirestoreString(activeDoc.fields, 'firebaseUid') || rawStudentId;

      const commitRes = await commitStudentQuotaFields(
        projectId,
        rawStudentId,
        saToken,
        fetchFn,
        { dateKey: todayKey, used: nextUsed, lastUsedAt: nowIso, firebaseUid },
        activeDoc.updateTime
      );

      if (commitRes.committed) {
        reserved = true;
        firestorePersisted = true;
        reservedQuota = computeStudentQuotaState(
          {
            aiQuotaDate: todayKey,
            aiQuotaUsed: nextUsed,
            aiQuotaLimit: limitOverride,
            aiLastUsedAt: nowIso,
          },
          schoolLimit,
          now,
          'student'
        );
        memoryStudentQuotaStore.delete(rawStudentId);
        break;
      }

      if (commitRes.status === 409 || commitRes.status === 400) {
        continue;
      }

      // Firestore rejected REST commit (403 when Service Account / rules are not configured yet):
      // Enforce atomically in server memory + signed HttpOnly cookie so quota still holds.
      reserved = true;
      firestorePersisted = false;
      reservedQuota = computeStudentQuotaState(
        {
          aiQuotaDate: todayKey,
          aiQuotaUsed: nextUsed,
          aiQuotaLimit: limitOverride,
          aiLastUsedAt: nowIso,
        },
        schoolLimit,
        now,
        'student'
      );
      memoryStudentQuotaStore.set(rawStudentId, {
        dateKey: todayKey,
        used: nextUsed,
        lastUsedAt: nowIso,
        synced: false,
      });
      break;
    }

    if (!reserved) {
      return {
        status: 409,
        body: {
          error: 'Conflit de mise à jour du quota. Réessaie dans un instant.',
          quota: initialQuota,
        },
        setCookies,
      };
    }

    const aiReply = await runGeminiAssistant(validation.message, body.history, lang, env, deps);

    if (!aiReply.ok) {
      // Technical AI error: refund 1 credit atomically so student loses 0 credits!
      if (firestorePersisted) {
        memoryStudentQuotaStore.delete(rawStudentId);
        const latest = await fetchStudentDoc(projectId, rawStudentId, saToken, fetchFn);
        const firebaseUid =
          readFirestoreString(latest.doc?.fields, 'firebaseUid') || rawStudentId;
        await commitStudentQuotaFields(
          projectId,
          rawStudentId,
          saToken,
          fetchFn,
          {
            dateKey: todayKey,
            used: previousUsed,
            lastUsedAt: previousLastUsed,
            firebaseUid,
          },
          latest.doc?.updateTime
        ).catch(() => {});
      } else {
        memoryStudentQuotaStore.set(rawStudentId, {
          dateKey: todayKey,
          used: previousUsed,
          lastUsedAt: previousLastUsed,
          synced: false,
        });
      }

      const refundedQuota = computeStudentQuotaState(
        {
          aiQuotaDate: todayKey,
          aiQuotaUsed: previousUsed,
          aiQuotaLimit: readFirestoreNumber(activeDoc.fields, 'aiQuotaLimit'),
          aiLastUsedAt: previousLastUsed,
        },
        schoolLimit,
        now,
        'student'
      );

      const nextQuotaCookiePayload: SignedQuotaCookiePayload = {
        ...quotaCookie,
        students: {
          ...(quotaCookie.students ?? {}),
          [rawStudentId]: {
            d: todayKey,
            u: previousUsed,
            l: previousLastUsed,
            s: firestorePersisted,
          },
        },
      };
      setCookies.push(
        buildCookieString(
          QUOTA_COOKIE_NAME,
          signPayload(nextQuotaCookiePayload, env),
          7 * 24 * 60 * 60,
          secureCookie
        )
      );

      return {
        status: aiReply.status,
        body: { error: aiReply.error, quota: refundedQuota },
        setCookies,
      };
    }

    // Success: persist updated quota cookie (syncing guest cap too so logout cannot bypass)
    const prevGuestUsed = quotaCookie.guest?.d === todayKey ? quotaCookie.guest.u : 0;
    const nextQuotaCookiePayload: SignedQuotaCookiePayload = {
      students: {
        ...(quotaCookie.students ?? {}),
        [rawStudentId]: {
          d: todayKey,
          u: reservedQuota.used,
          l: reservedQuota.lastUsedAt,
          s: firestorePersisted,
        },
      },
      guest: {
        d: todayKey,
        u: Math.max(prevGuestUsed, reservedQuota.used),
        l: reservedQuota.lastUsedAt,
        s: false,
      },
    };
    setCookies.push(
      buildCookieString(
        QUOTA_COOKIE_NAME,
        signPayload(nextQuotaCookiePayload, env),
        7 * 24 * 60 * 60,
        secureCookie
      )
    );

    return {
      status: 200,
      body: { reply: aiReply.reply, quota: reservedQuota },
      setCookies,
    };
  }

  // UNAUTHENTICATED LANDING VISITOR QUOTA FLOW (Server-enforced cookie + IP memory cap)
  const guestKey = getGuestClientKey(headers);
  const memGuest = memoryGuestQuotaStore.get(guestKey);
  const memGuestUsed = memGuest && memGuest.dateKey === todayKey ? memGuest.used : 0;
  const ckGuestUsed =
    quotaCookie.guest && quotaCookie.guest.d === todayKey ? quotaCookie.guest.u : 0;
  const guestUsed = Math.max(memGuestUsed, ckGuestUsed);
  const guestLast =
    (quotaCookie.guest?.d === todayKey ? quotaCookie.guest.l : null) ||
    (memGuest?.dateKey === todayKey ? memGuest.lastUsedAt : null);

  const guestQuota = computeStudentQuotaState(
    {
      aiQuotaDate: todayKey,
      aiQuotaUsed: guestUsed,
      aiLastUsedAt: guestLast,
    },
    schoolLimit,
    now,
    'guest'
  );

  if (action === 'quota') {
    return { status: 200, body: { ok: true, quota: guestQuota } };
  }

  const validation = validateAssistantMessage(body.message);
  if (!validation.ok) {
    return { status: 400, body: { error: validation.error, quota: guestQuota } };
  }

  if (guestQuota.exhausted) {
    return {
      status: 429,
      body: {
        error: formatQuotaExhaustedText(guestQuota.limit, lang),
        quota: guestQuota,
        quotaExhausted: true,
      },
    };
  }

  const nextGuestUsed = guestUsed + 1;
  const nowIso = now.toISOString();
  memoryGuestQuotaStore.set(guestKey, {
    dateKey: todayKey,
    used: nextGuestUsed,
    lastUsedAt: nowIso,
    synced: false,
  });

  const aiReply = await runGeminiAssistant(validation.message, body.history, lang, env, deps);
  if (!aiReply.ok) {
    memoryGuestQuotaStore.set(guestKey, {
      dateKey: todayKey,
      used: guestUsed,
      lastUsedAt: guestLast,
      synced: false,
    });
    return {
      status: aiReply.status,
      body: { error: aiReply.error, quota: guestQuota },
    };
  }

  const updatedGuestQuota = computeStudentQuotaState(
    { aiQuotaDate: todayKey, aiQuotaUsed: nextGuestUsed, aiLastUsedAt: nowIso },
    schoolLimit,
    now,
    'guest'
  );
  const nextGuestCookiePayload: SignedQuotaCookiePayload = {
    ...quotaCookie,
    guest: { d: todayKey, u: nextGuestUsed, l: nowIso, s: false },
  };
  return {
    status: 200,
    body: { reply: aiReply.reply, quota: updatedGuestQuota },
    setCookies: [
      buildCookieString(
        QUOTA_COOKIE_NAME,
        signPayload(nextGuestCookiePayload, env),
        7 * 24 * 60 * 60,
        secureCookie
      ),
    ],
  };
}

async function runGeminiAssistant(
  cleanedMessage: string,
  rawHistory: unknown,
  lang: AppLang,
  env: Record<string, string | undefined>,
  deps: AssistantServerDeps
): Promise<{ ok: true; reply: string } | { ok: false; status: number; error: string }> {
  const apiKey = resolveServerGeminiApiKey(env);
  if (!apiKey) {
    return {
      ok: false,
      status: 503,
      error:
        "L'assistant IA n'est pas encore configuré sur le serveur (clé GEMINI_API_KEY manquante).",
    };
  }

  const history = sanitizeAssistantHistory(rawHistory);
  const input = buildAssistantInteractionInput(history, cleanedMessage);
  const systemInstruction = buildAssistantSystemInstruction(lang);

  const ai = deps.createAiClient
    ? deps.createAiClient(apiKey)
    : new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

  let lastErrorMsg = '';
  for (let i = 0; i < ASSISTANT_MODELS.length; i += 1) {
    const model = ASSISTANT_MODELS[i];
    try {
      const interaction = await ai.interactions.create({
        model,
        input,
        system_instruction: systemInstruction,
        ...(model === 'gemini-4-hydrogen'
          ? { generation_config: { thinking_level: 'low' } }
          : {}),
        store: false,
      });

      const reply = extractTextFromInteraction(
        interaction as {
          output_text?: string;
          steps?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }>;
        }
      );

      if (!reply) {
        return {
          ok: false,
          status: 502,
          error: "L'assistant n'a retourné aucune réponse. Réessaie dans un instant.",
        };
      }

      return { ok: true, reply };
    } catch (err) {
      lastErrorMsg = err instanceof Error ? err.message : String(err);
      const hasFallback = i < ASSISTANT_MODELS.length - 1;
      if (hasFallback && isModelUnavailableError(lastErrorMsg)) {
        continue;
      }
      if (!/404|NOT_FOUND|interactions/i.test(lastErrorMsg)) {
        const mapped = mapAssistantUpstreamError(lastErrorMsg);
        return { ok: false, status: mapped.status, error: mapped.error };
      }
    }
  }

  try {
    const contents = [
      ...history.map((item) => ({
        role: item.role,
        parts: [{ text: item.text }],
      })),
      {
        role: 'user' as const,
        parts: [{ text: cleanedMessage }],
      },
    ];
    const fallbackRes = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents,
      config: {
        systemInstruction,
      },
    });
    const reply = fallbackRes.text?.trim();
    if (reply) {
      return { ok: true, reply };
    }
    return {
      ok: false,
      status: 502,
      error: "L'assistant n'a retourné aucune réponse. Réessaie dans un instant.",
    };
  } catch (fallbackErr) {
    const msg = fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr);
    const mapped = mapAssistantUpstreamError(msg || lastErrorMsg);
    return { ok: false, status: mapped.status, error: mapped.error };
  }
}
