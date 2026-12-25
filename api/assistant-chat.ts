import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';

type AssistantLang = 'fr' | 'en' | 'ar';

interface ServerlessRequest {
  method?: string;
  url?: string;
  headers?: Record<string, string | string[] | undefined>;
  body?: unknown;
  [Symbol.asyncIterator]?: () => AsyncIterator<Uint8Array | string>;
}

interface ServerlessResponse {
  statusCode?: number;
  status?: (code: number) => ServerlessResponse;
  json?: (body: unknown) => void;
  setHeader?: (name: string, value: string | string[]) => void;
  end?: (chunk?: string) => void;
}

interface AssistantQuotaInfo {
  role: 'student' | 'prof' | 'guest';
  unlimited: boolean;
  dateKey: string;
  timezone: string;
  used: number;
  limit: number;
  remaining: number;
  exhausted: boolean;
  percentRemaining: number;
  lastUsedAt: string | null;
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

const MAX_MESSAGE_LENGTH = 1500;
const MAX_HISTORY_TURNS = 12;
const DEFAULT_AI_DAILY_QUOTA = 5;
const MIN_AI_DAILY_QUOTA = 1;
const MAX_AI_DAILY_QUOTA = 100;
const CASABLANCA_TIMEZONE = 'Africa/Casablanca';
const SESSION_COOKIE_NAME = 'robotix_ai_session';
const QUOTA_COOKIE_NAME = 'robotix_ai_quota_state';
const MAX_CAS_RETRIES = 5;
const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

const memoryStudentQuotaStore = new Map<string, MemoryQuotaEntry>();
const memoryGuestQuotaStore = new Map<string, MemoryQuotaEntry>();

let cachedGoogleCerts: { certs: Record<string, string>; expiresAt: number } | null = null;
let cachedSaToken: { token: string; expiresAt: number; clientEmail: string } | null = null;

function normalizeLang(value: unknown): AssistantLang {
  if (value === 'ar' || value === 'en' || value === 'fr') return value;
  return 'fr';
}

function getCasablancaDateKey(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: CASABLANCA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value ?? '1970';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

function parseOptionalDailyQuotaLimit(value: unknown): number | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  const parsed = typeof value === 'number' ? value : Number(String(value).trim());
  if (!Number.isFinite(parsed)) return undefined;
  const rounded = Math.floor(parsed);
  if (rounded < MIN_AI_DAILY_QUOTA || rounded > MAX_AI_DAILY_QUOTA) return undefined;
  return rounded;
}

function resolveEffectiveDailyLimit(
  studentLimit?: number | null,
  schoolLimit?: number | null
): number {
  const studentOverride = parseOptionalDailyQuotaLimit(studentLimit);
  if (studentOverride !== undefined) return studentOverride;
  const schoolDefault = parseOptionalDailyQuotaLimit(schoolLimit);
  if (schoolDefault !== undefined) return schoolDefault;
  return DEFAULT_AI_DAILY_QUOTA;
}

function computeQuotaState(
  input: {
    aiQuotaDate?: string | null;
    aiQuotaUsed?: number | null;
    aiQuotaLimit?: number | null;
    aiLastUsedAt?: string | null;
  },
  schoolLimit: number,
  now: Date,
  role: 'student' | 'guest'
): AssistantQuotaInfo {
  const dateKey = getCasablancaDateKey(now);
  const limit = resolveEffectiveDailyLimit(input.aiQuotaLimit, schoolLimit);
  const isSameDay = input.aiQuotaDate === dateKey;
  const rawUsed =
    isSameDay && typeof input.aiQuotaUsed === 'number' && Number.isFinite(input.aiQuotaUsed)
      ? Math.max(0, Math.floor(input.aiQuotaUsed))
      : 0;
  const remaining = Math.max(0, limit - rawUsed);
  const exhausted = remaining <= 0;
  const percentRemaining =
    limit > 0 ? Math.max(0, Math.min(100, Math.round((remaining / limit) * 100))) : 0;

  return {
    role,
    unlimited: false,
    dateKey,
    timezone: CASABLANCA_TIMEZONE,
    used: rawUsed,
    limit,
    remaining,
    exhausted,
    percentRemaining,
    lastUsedAt: input.aiLastUsedAt?.trim() || null,
  };
}

function createProfQuotaState(now: Date): AssistantQuotaInfo {
  return {
    role: 'prof',
    unlimited: true,
    dateKey: getCasablancaDateKey(now),
    timezone: CASABLANCA_TIMEZONE,
    used: 0,
    limit: 999,
    remaining: 999,
    exhausted: false,
    percentRemaining: 100,
    lastUsedAt: null,
  };
}

function formatQuotaExhaustedText(limit: number, lang: AssistantLang): string {
  const safeLimit = Math.max(1, Math.floor(limit));
  if (lang === 'ar') {
    return `لقد استعملت أسئلتك الـ ${safeLimit} لهذا اليوم. عُد غداً لمواصلة التعلّم مع مساعد Robotix!`;
  }
  if (lang === 'en') {
    return `You have used your ${safeLimit} questions for today. Come back tomorrow to keep learning with your Robotix assistant!`;
  }
  return `Tu as utilisé tes ${safeLimit} questions du jour. Reviens demain pour continuer à apprendre avec ton assistant Robotix !`;
}

function deriveSigningSecret(): Buffer {
  const material =
    process.env.ASSISTANT_SESSION_SECRET ||
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON ||
    process.env.GEMINI_API_KEY ||
    process.env.VITE_GEMINI_API_KEY ||
    EPHEMERAL_FALLBACK_SECRET;
  return crypto.createHash('sha256').update(`robotix-ai:${material}`).digest();
}

function signPayload(payload: unknown): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', deriveSigningSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySignedPayload<T>(token: string | undefined | null): T | null {
  if (!token || typeof token !== 'string') return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  const expected = crypto
    .createHmac('sha256', deriveSigningSecret())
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

function parseCookieHeader(cookieHeader: string | undefined | null): Record<string, string> {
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
  headers: Record<string, string | string[] | undefined> | undefined
): boolean {
  const proto = getHeader(headers, 'x-forwarded-proto').toLowerCase();
  if (proto === 'https') return true;
  if (process.env.VERCEL === '1') return true;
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

function resolveFirebaseProjectId(): string {
  return (
    process.env.FIREBASE_PROJECT_ID ||
    process.env.VITE_FIREBASE_PROJECT_ID ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
    process.env.GCLOUD_PROJECT ||
    'info-f6979'
  ).trim();
}

function firestoreDocBase(projectId: string): string {
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/(default)/documents`;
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

async function getServiceAccountAccessToken(now: Date): Promise<string | null> {
  const rawJson = (
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON ||
    process.env.GOOGLE_SERVICE_ACCOUNT_JSON ||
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

  const resp = await fetch(tokenUri, {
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

async function verifyFirebaseIdToken(
  token: string,
  projectId: string,
  now: Date
): Promise<{ uid: string; email?: string } | null> {
  const nowSec = Math.floor(now.getTime() / 1000);
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  let header: { alg?: string; kid?: string };
  let payload: {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    email?: string;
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
    const certRes = await fetch(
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

async function fetchSchoolDailyLimit(
  projectId: string,
  authToken: string | null
): Promise<number> {
  const headers: Record<string, string> = {};
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  try {
    const base = firestoreDocBase(projectId);
    const res = await fetch(`${base}/schools/ecole_principale`, { headers });
    if (res.ok) {
      const doc = (await res.json()) as FirestoreDocumentRaw;
      const parsed = parseOptionalDailyQuotaLimit(
        readFirestoreNumber(doc.fields, 'assistantDailyLimit')
      );
      if (parsed !== undefined) return parsed;
    }
    const listRes = await fetch(`${base}/schools?pageSize=1`, { headers });
    if (listRes.ok) {
      const listJson = (await listRes.json()) as { documents?: FirestoreDocumentRaw[] };
      const first = listJson.documents?.[0];
      const parsed = parseOptionalDailyQuotaLimit(
        readFirestoreNumber(first?.fields, 'assistantDailyLimit')
      );
      if (parsed !== undefined) return parsed;
    }
  } catch {
    // Fallback to default 5
  }
  return DEFAULT_AI_DAILY_QUOTA;
}

async function fetchStudentDoc(
  projectId: string,
  studentId: string,
  authToken: string | null
): Promise<{ status: number; doc: FirestoreDocumentRaw | null }> {
  const headers: Record<string, string> = {};
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  const res = await fetch(
    `${firestoreDocBase(projectId)}/students/${encodeURIComponent(studentId)}`,
    { headers }
  );
  if (!res.ok) return { status: res.status, doc: null };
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
  const memUsed = mem && mem.dateKey === todayKey && !mem.synced ? mem.used : 0;
  const memLast = mem && mem.dateKey === todayKey && !mem.synced ? mem.lastUsedAt : null;

  const ck = quotaCookie?.students?.[studentId];
  const ckUsed = ck && ck.d === todayKey && ck.s === false ? Math.max(0, Math.floor(ck.u)) : 0;
  const ckLast = ck && ck.d === todayKey && ck.s === false ? ck.l ?? null : null;

  return {
    used: Math.max(docUsed, memUsed, ckUsed),
    lastUsedAt: ckLast || memLast || docLast,
  };
}

async function commitStudentQuotaFields(
  projectId: string,
  studentId: string,
  authToken: string | null,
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

  const res = await fetch(`${firestoreDocBase(projectId)}:commit`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ writes: [writePayload] }),
  });

  return { status: res.status, committed: res.ok };
}

function getGuestClientKey(headers: Record<string, string | string[] | undefined>): string {
  const fwd = getHeader(headers, 'x-forwarded-for').split(',')[0]?.trim();
  const ua = getHeader(headers, 'user-agent').slice(0, 80);
  return crypto.createHash('sha256').update(`${fwd || 'local'}|${ua}`).digest('hex').slice(0, 20);
}

function buildSystemInstruction(lang: AssistantLang): string {
  if (lang === 'ar') {
    return [
      'أنت المساعد التربوي الذكي لمنصة "Informatique Collège" لتلاميذ الإعدادي (1APIC و 2APIC و 3APIC).',
      'اشرح مفاهيم المعلوميات (Microsoft Word و Microsoft Excel و HTML والبرمجة بلغة Python ومكونات الحاسوب) بأسلوب بسيط وواضح ومشجع خطوة بخطوة.',
      'أجب باللغة العربية ما لم يكتب التلميذ بلغة أخرى، وقدم أمثلة تطبيقية مختصرة.',
    ].join(' ');
  }
  if (lang === 'en') {
    return [
      'You are the educational AI assistant for "Informatique Collège", helping middle school students (1APIC, 2APIC, 3APIC).',
      'Explain computing concepts (Microsoft Word, Microsoft Excel, HTML web creation, Python programming, and computer basics) clearly, warmly, and step by step.',
      'Keep answers concise (under 180 words unless the student asks for more) and include a small practical example when helpful.',
    ].join(' ');
  }
  return [
    'Tu es l’Assistant IA éducatif de la plateforme « Informatique Collège » (niveaux 1APIC, 2APIC et 3APIC).',
    'Tu aides les élèves et les parents avec bienveillance en informatique : Microsoft Word, Microsoft Excel (formules SI, SOMME, MOYENNE, RECHERCHEV), création de sites Web HTML, programmation Python et bases de l’ordinateur.',
    'Réponds en français clair, structuré et pédagogique avec de courts exemples pratiques adaptés aux collégiens (environ 150 mots maximum sauf demande détaillée).',
  ].join(' ');
}

function sanitizeHistory(
  rawHistory: unknown
): Array<{ role: 'user' | 'model'; text: string }> {
  if (!Array.isArray(rawHistory)) return [];
  const turns: Array<{ role: 'user' | 'model'; text: string }> = [];
  for (const item of rawHistory) {
    if (!item || typeof item !== 'object') continue;
    const rawRole = (item as { role?: unknown }).role;
    const rawText = (item as { text?: unknown }).text;
    const failed = (item as { failed?: unknown }).failed;
    if (failed === true || typeof rawText !== 'string') continue;
    const text = rawText.trim().slice(0, MAX_MESSAGE_LENGTH);
    if (!text) continue;
    const role: 'user' | 'model' =
      rawRole === 'assistant' || rawRole === 'model' ? 'model' : 'user';
    const last = turns[turns.length - 1];
    if (last && last.role === role) {
      last.text = `${last.text}\n${text}`.slice(0, MAX_MESSAGE_LENGTH);
    } else {
      turns.push({ role, text });
    }
  }
  while (turns.length > 0 && turns[turns.length - 1].role === 'user') {
    turns.pop();
  }
  return turns.slice(-MAX_HISTORY_TURNS);
}

async function readRequestBody(req: ServerlessRequest): Promise<Record<string, unknown>> {
  let raw = req.body;
  if (raw === undefined && typeof req[Symbol.asyncIterator] === 'function') {
    const chunks: string[] = [];
    for await (const chunk of req as AsyncIterable<Uint8Array | string>) {
      chunks.push(typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8'));
    }
    raw = chunks.join('');
  }
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  if (raw && typeof raw === 'object') {
    return raw as Record<string, unknown>;
  }
  return {};
}

function sendJson(
  res: ServerlessResponse,
  statusCode: number,
  payload: unknown,
  setCookies?: string[]
): void {
  res.setHeader?.('Content-Type', 'application/json; charset=utf-8');
  if (setCookies && setCookies.length > 0) {
    res.setHeader?.('Set-Cookie', setCookies);
  }
  if (typeof res.status === 'function') {
    const chained = res.status(statusCode);
    if (typeof chained?.json === 'function') {
      chained.json(payload);
      return;
    }
  }
  res.statusCode = statusCode;
  res.end?.(JSON.stringify(payload));
}

function extractInteractionText(interaction: {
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

function mapUpstreamError(rawMsg: string): { status: number; error: string } {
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
        'Erreur de configuration de la clé API Gemini (vérifie GEMINI_API_KEY ou VITE_GEMINI_API_KEY sur Vercel).',
    };
  }
  return {
    status: 502,
    error: "Impossible de joindre l'assistant IA pour le moment. Réessaie.",
  };
}

async function runGeminiAssistant(
  cleanedMessage: string,
  rawHistory: unknown,
  lang: AssistantLang
): Promise<{ ok: true; reply: string } | { ok: false; status: number; error: string }> {
  const apiKey = (
    process.env.GEMINI_API_KEY ||
    process.env.VITE_GEMINI_API_KEY ||
    process.env.VITE_API_KEY ||
    process.env.API_KEY ||
    ''
  ).trim();

  if (!apiKey) {
    return {
      ok: false,
      status: 503,
      error:
        "L'assistant IA n'est pas encore configuré sur le serveur (clé GEMINI_API_KEY ou VITE_GEMINI_API_KEY manquante).",
    };
  }

  const history = sanitizeHistory(rawHistory);
  const systemInstruction = buildSystemInstruction(lang);

  const interactionInput = [
    ...history.map((item) => ({
      type: (item.role === 'model' ? 'model_output' : 'user_input') as
        | 'user_input'
        | 'model_output',
      content: [{ type: 'text' as const, text: item.text }],
    })),
    {
      type: 'user_input' as const,
      content: [{ type: 'text' as const, text: cleanedMessage }],
    },
  ];

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const models = ['gemini-3.5-flash-lite', 'gemini-4-hydrogen'] as const;
  let lastErrMsg = '';

  for (let i = 0; i < models.length; i += 1) {
    const model = models[i];
    try {
      const interaction = await ai.interactions.create({
        model,
        input: interactionInput,
        system_instruction: systemInstruction,
        ...(model === 'gemini-4-hydrogen'
          ? { generation_config: { thinking_level: 'low' as const } }
          : {}),
        store: false,
      });

      const reply = extractInteractionText(
        interaction as {
          output_text?: string;
          steps?: Array<{
            type?: string;
            content?: Array<{ type?: string; text?: string }>;
          }>;
        }
      );

      if (reply) {
        return { ok: true, reply };
      }
      return {
        ok: false,
        status: 502,
        error: "L'assistant n'a retourné aucune réponse. Réessaie dans un instant.",
      };
    } catch (err) {
      lastErrMsg = err instanceof Error ? err.message : String(err);
      if (
        i < models.length - 1 &&
        /404|NOT_FOUND|not found|is not supported|unsupported/i.test(lastErrMsg)
      ) {
        continue;
      }
      if (!/404|NOT_FOUND|interactions/i.test(lastErrMsg)) {
        const mapped = mapUpstreamError(lastErrMsg);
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
    const mapped = mapUpstreamError(msg || lastErrMsg);
    return { ok: false, status: mapped.status, error: mapped.error };
  }
}

export default async function handler(
  req: ServerlessRequest,
  res: ServerlessResponse
): Promise<void> {
  try {
    if (req.method === 'OPTIONS') {
      res.setHeader?.('Allow', 'GET, POST, OPTIONS');
      if (typeof res.status === 'function') {
        const chained = res.status(204);
        if (typeof chained?.end === 'function') {
          chained.end();
          return;
        }
      }
      res.statusCode = 204;
      res.end?.();
      return;
    }

    if (req.method !== 'POST' && req.method !== 'GET') {
      res.setHeader?.('Allow', 'GET, POST, OPTIONS');
      sendJson(res, 405, { error: 'Méthode non autorisée.' });
      return;
    }

    const now = new Date();
    const todayKey = getCasablancaDateKey(now);
    const projectId = resolveFirebaseProjectId();
    const headers = req.headers ?? {};
    const secureCookie = shouldUseSecureCookie(headers);

    const cookies = parseCookieHeader(getHeader(headers, 'cookie'));
    const sessionCookie = verifySignedPayload<SignedSessionPayload>(
      cookies[SESSION_COOKIE_NAME]
    );
    const quotaCookie =
      verifySignedPayload<SignedQuotaCookiePayload>(cookies[QUOTA_COOKIE_NAME]) ?? {};

    let body: Record<string, unknown> = {};
    if (req.method === 'GET') {
      const parsedUrl = new URL(req.url || '/api/assistant-chat', 'http://localhost');
      body = {
        action: 'quota',
        studentId: parsedUrl.searchParams.get('studentId') || undefined,
      };
    } else {
      body = await readRequestBody(req);
    }

    const action = typeof body.action === 'string' ? body.action.trim().toLowerCase() : 'chat';
    const lang = normalizeLang(body.lang);

    if (action === 'logout') {
      sendJson(
        res,
        200,
        {
          ok: true,
          quota: computeQuotaState({}, DEFAULT_AI_DAILY_QUOTA, now, 'guest'),
        },
        [buildCookieString(SESSION_COOKIE_NAME, '', 0, secureCookie)]
      );
      return;
    }

    const authHeader = getHeader(headers, 'authorization');
    const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
    const idToken = bearerMatch?.[1]?.trim() ?? '';
    let verifiedProf: { uid: string; email?: string } | null = null;
    if (idToken) {
      verifiedProf = await verifyFirebaseIdToken(idToken, projectId, now);
      if (!verifiedProf) {
        sendJson(res, 401, {
          error: 'Session Professeur expirée ou invalide. Reconnecte-toi.',
        });
        return;
      }
    }

    const rawStudentId =
      typeof body.studentId === 'string' && body.studentId.trim() ? body.studentId.trim() : '';

    if (action === 'admin-reset') {
      if (!verifiedProf) {
        sendJson(res, 403, { error: 'Action réservée au Professeur connecté.' });
        return;
      }
      if (rawStudentId) {
        memoryStudentQuotaStore.delete(rawStudentId);
      }
      sendJson(res, 200, { ok: true, quota: createProfQuotaState(now) });
      return;
    }

    if (verifiedProf && !rawStudentId) {
      const profQuota = createProfQuotaState(now);
      if (action === 'quota') {
        sendJson(res, 200, { ok: true, quota: profQuota });
        return;
      }
      const cleanedMessage =
        typeof body.message === 'string'
          ? body.message.replace(/\s+/g, ' ').trim().slice(0, MAX_MESSAGE_LENGTH)
          : '';
      if (!cleanedMessage) {
        sendJson(res, 400, {
          error: 'Écris une question avant d’envoyer ton message.',
          quota: profQuota,
        });
        return;
      }
      const aiReply = await runGeminiAssistant(cleanedMessage, body.history, lang);
      if (!aiReply.ok) {
        sendJson(res, aiReply.status, { error: aiReply.error, quota: profQuota });
        return;
      }
      sendJson(res, 200, { reply: aiReply.reply, quota: profQuota });
      return;
    }

    const saToken = await getServiceAccountAccessToken(now);
    const schoolLimit = await fetchSchoolDailyLimit(projectId, saToken);

    if (rawStudentId) {
      const studentFetch = await fetchStudentDoc(projectId, rawStudentId, saToken);
      if (studentFetch.status === 404 || !studentFetch.doc) {
        sendJson(res, 404, { error: 'Compte élève introuvable dans Firestore.' });
        return;
      }

      const authCheck = verifyStudentCredentials(rawStudentId, studentFetch.doc, body, sessionCookie);
      if (!authCheck.ok) {
        sendJson(res, authCheck.status, { error: authCheck.error });
        return;
      }

      const nextSessionCookieVal = signPayload({
        studentId: rawStudentId,
        codeHash: authCheck.codeHash,
        exp: Math.floor(now.getTime() / 1000) + 30 * 24 * 60 * 60,
      } satisfies SignedSessionPayload);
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
      const initialQuota = computeQuotaState(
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
        sendJson(res, 200, { ok: true, quota: initialQuota }, setCookies);
        return;
      }

      const cleanedMessage =
        typeof body.message === 'string'
          ? body.message.replace(/\s+/g, ' ').trim().slice(0, MAX_MESSAGE_LENGTH)
          : '';
      if (!cleanedMessage) {
        sendJson(
          res,
          400,
          { error: 'Écris une question avant d’envoyer ton message.', quota: initialQuota },
          setCookies
        );
        return;
      }

      let reserved = false;
      let firestorePersisted = false;
      let previousUsed = reconciledInitial.used;
      let previousLastUsed = reconciledInitial.lastUsedAt;
      let reservedQuota = initialQuota;
      let activeDoc = studentFetch.doc;

      for (let attempt = 0; attempt < MAX_CAS_RETRIES; attempt += 1) {
        if (attempt > 0) {
          const refetch = await fetchStudentDoc(projectId, rawStudentId, saToken);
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
        const currentQuota = computeQuotaState(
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
          sendJson(
            res,
            429,
            {
              error: formatQuotaExhaustedText(currentQuota.limit, lang),
              quota: currentQuota,
              quotaExhausted: true,
            },
            setCookies
          );
          return;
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
          { dateKey: todayKey, used: nextUsed, lastUsedAt: nowIso, firebaseUid },
          activeDoc.updateTime
        );

        if (commitRes.committed) {
          reserved = true;
          firestorePersisted = true;
          reservedQuota = computeQuotaState(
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

        reserved = true;
        firestorePersisted = false;
        reservedQuota = computeQuotaState(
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
        sendJson(
          res,
          409,
          {
            error: 'Conflit de mise à jour du quota. Réessaie dans un instant.',
            quota: initialQuota,
          },
          setCookies
        );
        return;
      }

      const aiReply = await runGeminiAssistant(cleanedMessage, body.history, lang);
      if (!aiReply.ok) {
        if (firestorePersisted) {
          memoryStudentQuotaStore.delete(rawStudentId);
          const latest = await fetchStudentDoc(projectId, rawStudentId, saToken);
          const firebaseUid =
            readFirestoreString(latest.doc?.fields, 'firebaseUid') || rawStudentId;
          await commitStudentQuotaFields(
            projectId,
            rawStudentId,
            saToken,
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

        const refundedQuota = computeQuotaState(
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
            signPayload(nextQuotaCookiePayload),
            7 * 24 * 60 * 60,
            secureCookie
          )
        );
        sendJson(res, aiReply.status, { error: aiReply.error, quota: refundedQuota }, setCookies);
        return;
      }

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
          signPayload(nextQuotaCookiePayload),
          7 * 24 * 60 * 60,
          secureCookie
        )
      );
      sendJson(res, 200, { reply: aiReply.reply, quota: reservedQuota }, setCookies);
      return;
    }

    // Unauthenticated landing visitor quota
    const guestKey = getGuestClientKey(headers);
    const memGuest = memoryGuestQuotaStore.get(guestKey);
    const memGuestUsed = memGuest && memGuest.dateKey === todayKey ? memGuest.used : 0;
    const ckGuestUsed =
      quotaCookie.guest && quotaCookie.guest.d === todayKey ? quotaCookie.guest.u : 0;
    const guestUsed = Math.max(memGuestUsed, ckGuestUsed);
    const guestLast =
      (quotaCookie.guest?.d === todayKey ? quotaCookie.guest.l : null) ||
      (memGuest?.dateKey === todayKey ? memGuest.lastUsedAt : null);

    const guestQuota = computeQuotaState(
      { aiQuotaDate: todayKey, aiQuotaUsed: guestUsed, aiLastUsedAt: guestLast },
      schoolLimit,
      now,
      'guest'
    );

    if (action === 'quota') {
      sendJson(res, 200, { ok: true, quota: guestQuota });
      return;
    }

    const cleanedMessage =
      typeof body.message === 'string'
        ? body.message.replace(/\s+/g, ' ').trim().slice(0, MAX_MESSAGE_LENGTH)
        : '';
    if (!cleanedMessage) {
      sendJson(res, 400, {
        error: 'Écris une question avant d’envoyer ton message.',
        quota: guestQuota,
      });
      return;
    }

    if (guestQuota.exhausted) {
      sendJson(res, 429, {
        error: formatQuotaExhaustedText(guestQuota.limit, lang),
        quota: guestQuota,
        quotaExhausted: true,
      });
      return;
    }

    const nextGuestUsed = guestUsed + 1;
    const nowIso = now.toISOString();
    memoryGuestQuotaStore.set(guestKey, {
      dateKey: todayKey,
      used: nextGuestUsed,
      lastUsedAt: nowIso,
      synced: false,
    });

    const aiReply = await runGeminiAssistant(cleanedMessage, body.history, lang);
    if (!aiReply.ok) {
      memoryGuestQuotaStore.set(guestKey, {
        dateKey: todayKey,
        used: guestUsed,
        lastUsedAt: guestLast,
        synced: false,
      });
      sendJson(res, aiReply.status, { error: aiReply.error, quota: guestQuota });
      return;
    }

    const updatedGuestQuota = computeQuotaState(
      { aiQuotaDate: todayKey, aiQuotaUsed: nextGuestUsed, aiLastUsedAt: nowIso },
      schoolLimit,
      now,
      'guest'
    );
    const nextGuestCookiePayload: SignedQuotaCookiePayload = {
      ...quotaCookie,
      guest: { d: todayKey, u: nextGuestUsed, l: nowIso, s: false },
    };
    sendJson(res, 200, { reply: aiReply.reply, quota: updatedGuestQuota }, [
      buildCookieString(
        QUOTA_COOKIE_NAME,
        signPayload(nextGuestCookiePayload),
        7 * 24 * 60 * 60,
        secureCookie
      ),
    ]);
  } catch (fatalErr) {
    const msg = fatalErr instanceof Error ? fatalErr.message : 'Erreur interne serveur';
    sendJson(res, 500, {
      error: `Erreur serveur de l'assistant IA : ${msg.slice(0, 140)}`,
    });
  }
}
