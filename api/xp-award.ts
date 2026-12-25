import crypto from 'node:crypto';

type XpActivityType =
  | 'lesson'
  | 'exercice'
  | 'evaluation'
  | 'submission_bravo'
  | 'recherche'
  | 'atelier'
  | 'atelier_semaine'
  | 'scratch'
  | 'prof_activity';

interface ServerlessRequest {
  method?: string;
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

interface FirestoreFieldValue {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
  mapValue?: { fields?: Record<string, FirestoreFieldValue> };
}

interface FirestoreDocRaw {
  name?: string;
  updateTime?: string;
  fields?: Record<string, FirestoreFieldValue>;
}

interface XpActivityEntry {
  key: string;
  type: XpActivityType;
  title: string;
  xp: number;
  sourceId: string;
  lessonId?: string;
  awardedAt: string;
  awardedBy: 'server' | 'prof' | 'legacy';
  uid?: string;
}

const XP_REWARDS = {
  lesson: 10,
  submission_bravo: 15,
  recherche: 15,
  atelier: 20,
  atelier_semaine: 10,
  scratch: 25,
  evaluationMinScoreSur20: 10,
  maxCustomProfXp: 50,
} as const;

const VALID_TYPES = new Set<XpActivityType>([
  'lesson',
  'exercice',
  'evaluation',
  'submission_bravo',
  'recherche',
  'atelier',
  'atelier_semaine',
  'scratch',
  'prof_activity',
]);

const MAX_CAS_RETRIES = 5;
let cachedGoogleCerts: { certs: Record<string, string>; expiresAt: number } | null = null;
let cachedSaToken: { token: string; expiresAt: number; clientEmail: string } | null = null;

function sanitizeId(raw: string): string {
  return String(raw ?? '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 80);
}

function roundXp(val: number): number {
  if (!Number.isFinite(val) || val <= 0) return 0;
  return Math.round(val * 10) / 10;
}

function isRealAuthUid(uid: string, studentDocId: string): boolean {
  const trimmed = uid.trim();
  if (!trimmed || trimmed === studentDocId.trim()) return false;
  return /^[a-zA-Z0-9_-]{16,128}$/.test(trimmed);
}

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

function readStr(fields: Record<string, FirestoreFieldValue> | undefined, key: string): string {
  const v = fields?.[key]?.stringValue;
  return typeof v === 'string' ? v : '';
}

function readBool(fields: Record<string, FirestoreFieldValue> | undefined, key: string): boolean {
  return fields?.[key]?.booleanValue === true;
}

function readNum(
  fields: Record<string, FirestoreFieldValue> | undefined,
  key: string
): number | undefined {
  const f = fields?.[key];
  if (!f) return undefined;
  if (f.integerValue !== undefined) {
    const n = Number(f.integerValue);
    return Number.isFinite(n) ? n : undefined;
  }
  if (typeof f.doubleValue === 'number' && Number.isFinite(f.doubleValue)) {
    return f.doubleValue;
  }
  return undefined;
}

function resolveProjectId(): string {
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

async function readJsonBody(req: ServerlessRequest): Promise<Record<string, unknown>> {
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
  return raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
}

function sendJson(res: ServerlessResponse, statusCode: number, payload: unknown): void {
  res.setHeader?.('Content-Type', 'application/json; charset=utf-8');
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

async function verifyIdToken(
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
  if (!verifier.verify(cert, parts[2], 'base64url')) return null;

  return { uid: payload.sub, email: typeof payload.email === 'string' ? payload.email : undefined };
}

async function getSaToken(now: Date): Promise<string | null> {
  const rawJson = (
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON ||
    process.env.GOOGLE_SERVICE_ACCOUNT_JSON ||
    ''
  ).trim();
  if (!rawJson) return null;

  let creds: { client_email?: string; private_key?: string; token_uri?: string };
  try {
    creds = JSON.parse(rawJson);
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
  const input = `${header}.${claim}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(input);
  const assertion = `${input}.${signer.sign(privateKey, 'base64url')}`;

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

function isAllowedProf(
  caller: { uid: string; email?: string },
  studentUid: string,
  studentId: string
): boolean {
  const allowlistRaw = (process.env.PROF_ALLOWED_EMAILS || '').trim();
  if (allowlistRaw) {
    const list = allowlistRaw
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    return Boolean(caller.email && list.includes(caller.email.toLowerCase()));
  }
  if (isRealAuthUid(studentUid, studentId) && caller.uid === studentUid) return false;
  return true;
}

function decodeXpMap(fields: Record<string, FirestoreFieldValue> | undefined): Record<string, XpActivityEntry> {
  const raw = fields?.xpActivities?.mapValue?.fields;
  if (!raw) return {};
  const out: Record<string, XpActivityEntry> = {};
  for (const [k, v] of Object.entries(raw)) {
    const ef = v?.mapValue?.fields;
    if (!ef) continue;
    const type = readStr(ef, 'type') as XpActivityType;
    const xp = roundXp(readNum(ef, 'xp') ?? 0);
    if (!VALID_TYPES.has(type) || xp <= 0) continue;
    out[k] = {
      key: k,
      type,
      title: readStr(ef, 'title') || type,
      xp,
      sourceId: readStr(ef, 'sourceId'),
      lessonId: readStr(ef, 'lessonId') || undefined,
      awardedAt: readStr(ef, 'awardedAt'),
      awardedBy: (readStr(ef, 'awardedBy') as XpActivityEntry['awardedBy']) || 'server',
      uid: readStr(ef, 'uid') || undefined,
    };
  }
  return out;
}

function encodeXpMap(map: Record<string, XpActivityEntry>): FirestoreFieldValue {
  const fields: Record<string, FirestoreFieldValue> = {};
  for (const [k, e] of Object.entries(map)) {
    const ef: Record<string, FirestoreFieldValue> = {
      key: { stringValue: e.key },
      type: { stringValue: e.type },
      title: { stringValue: e.title },
      xp: { doubleValue: e.xp },
      sourceId: { stringValue: e.sourceId },
      awardedAt: { stringValue: e.awardedAt },
      awardedBy: { stringValue: e.awardedBy },
    };
    if (e.lessonId) ef.lessonId = { stringValue: e.lessonId };
    if (e.uid) ef.uid = { stringValue: e.uid };
    fields[k] = { mapValue: { fields: ef } };
  }
  return { mapValue: { fields } };
}

function computeTotal(
  results: Array<{ id: string; type: 'exercice' | 'evaluation'; score: number }>,
  xpMap: Record<string, XpActivityEntry>
): { totalXp: number; legacyXp: number; activityXp: number } {
  const seen = new Set<string>();
  let legacyXp = 0;
  for (const r of results) {
    const s = roundXp(r.score);
    if (s <= 0) continue;
    const key = `${r.type}:${sanitizeId(r.id)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    legacyXp += s;
  }
  let activityXp = 0;
  for (const [k, entry] of Object.entries(xpMap)) {
    if (seen.has(k)) continue;
    seen.add(k);
    activityXp += roundXp(entry.xp);
  }
  return {
    totalXp: roundXp(legacyXp + activityXp),
    legacyXp: roundXp(legacyXp),
    activityXp: roundXp(activityXp),
  };
}

function resolveCanonicalXp(
  type: XpActivityType,
  scoreSur20?: number,
  customXp?: number
): number | null {
  switch (type) {
    case 'lesson':
      return XP_REWARDS.lesson;
    case 'submission_bravo':
      return XP_REWARDS.submission_bravo;
    case 'recherche':
      return XP_REWARDS.recherche;
    case 'atelier':
      return XP_REWARDS.atelier;
    case 'atelier_semaine':
      return XP_REWARDS.atelier_semaine;
    case 'scratch':
      return XP_REWARDS.scratch;
    case 'exercice': {
      const s = roundXp(Math.min(20, Math.max(0, Number(scoreSur20 ?? 0))));
      return s > 0 ? s : null;
    }
    case 'evaluation': {
      const s = roundXp(Math.min(20, Math.max(0, Number(scoreSur20 ?? 0))));
      return s >= XP_REWARDS.evaluationMinScoreSur20 ? s : null;
    }
    case 'prof_activity': {
      const n = Number(customXp ?? 0);
      if (!Number.isFinite(n) || n <= 0) return null;
      return roundXp(Math.min(XP_REWARDS.maxCustomProfXp, n));
    }
    default:
      return null;
  }
}

async function fetchDoc(
  projectId: string,
  col: string,
  id: string,
  saToken: string
): Promise<{ status: number; doc: FirestoreDocRaw | null }> {
  const res = await fetch(`${firestoreDocBase(projectId)}/${col}/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${saToken}` },
  });
  if (!res.ok) return { status: res.status, doc: null };
  return { status: 200, doc: (await res.json().catch(() => null)) as FirestoreDocRaw | null };
}

async function fetchStudentResults(
  projectId: string,
  studentId: string,
  saToken: string
): Promise<Array<{ id: string; type: 'exercice' | 'evaluation'; score: number }>> {
  const res = await fetch(`${firestoreDocBase(projectId)}:runQuery`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'results' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'studentId' },
            op: 'EQUAL',
            value: { stringValue: studentId },
          },
        },
      },
    }),
  });
  if (!res.ok) return [];
  const rows = (await res.json().catch(() => [])) as Array<{ document?: FirestoreDocRaw }>;
  const out: Array<{ id: string; type: 'exercice' | 'evaluation'; score: number }> = [];
  for (const row of rows) {
    const id = row.document?.name?.split('/').pop() || '';
    if (!id) continue;
    out.push({
      id,
      type: readStr(row.document?.fields, 'type') === 'evaluation' ? 'evaluation' : 'exercice',
      score: readNum(row.document?.fields, 'score') ?? 0,
    });
  }
  return out;
}

async function commitStudentXp(
  projectId: string,
  studentId: string,
  saToken: string,
  points: number,
  xpMap: Record<string, XpActivityEntry>,
  nowIso: string,
  updateTime?: string
): Promise<{ status: number; committed: boolean }> {
  const write: Record<string, unknown> = {
    updateMask: { fieldPaths: ['points', 'xpActivities', 'derniereActivite'] },
    update: {
      name: `projects/${projectId}/databases/(default)/documents/students/${studentId}`,
      fields: {
        points: { doubleValue: points },
        xpActivities: encodeXpMap(xpMap),
        derniereActivite: { stringValue: nowIso },
      },
    },
  };
  if (updateTime) write.currentDocument = { updateTime };
  const res = await fetch(`${firestoreDocBase(projectId)}:commit`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ writes: [write] }),
  });
  return { status: res.status, committed: res.ok };
}

export default async function handler(
  req: ServerlessRequest,
  res: ServerlessResponse
): Promise<void> {
  try {
    if (req.method === 'OPTIONS') {
      res.setHeader?.('Allow', 'POST, OPTIONS');
      if (typeof res.status === 'function') {
        res.status(204).end?.();
        return;
      }
      res.statusCode = 204;
      res.end?.();
      return;
    }
    if (req.method !== 'POST') {
      res.setHeader?.('Allow', 'POST, OPTIONS');
      sendJson(res, 405, { error: 'Méthode non autorisée.' });
      return;
    }

    const now = new Date();
    const nowIso = now.toISOString();
    const projectId = resolveProjectId();

    const authHeader = getHeader(req.headers, 'authorization');
    const idToken = authHeader.match(/^Bearer\s+(.+)$/i)?.[1]?.trim() ?? '';
    if (!idToken) {
      sendJson(res, 401, { error: 'Authentification Firebase requise pour modifier les XP.' });
      return;
    }
    const caller = await verifyIdToken(idToken, projectId, now);
    if (!caller) {
      sendJson(res, 401, { error: 'Jeton Firebase invalide ou expiré.' });
      return;
    }

    const body = await readJsonBody(req);
    const action = typeof body.action === 'string' ? body.action.trim().toLowerCase() : 'award';
    const studentId = typeof body.studentId === 'string' ? body.studentId.trim() : '';
    if (!studentId || !/^[a-zA-Z0-9_-]{1,128}$/.test(studentId)) {
      sendJson(res, 400, { error: 'studentId invalide.' });
      return;
    }

    const saToken = await getSaToken(now);
    if (!saToken) {
      sendJson(res, 503, {
        error: 'Compte de service serveur non configuré (FIREBASE_SERVICE_ACCOUNT_JSON manquant).',
        serverUnconfigured: true,
      });
      return;
    }

    const initialStudent = await fetchDoc(projectId, 'students', studentId, saToken);
    if (!initialStudent.doc) {
      sendJson(res, 404, { error: 'Élève introuvable.' });
      return;
    }

    const studentUid = readStr(initialStudent.doc.fields, 'firebaseUid');
    const isProf = isAllowedProf(caller, studentUid, studentId);
    const type = typeof body.type === 'string' ? (body.type.trim() as XpActivityType) : undefined;
    const sourceId = sanitizeId(typeof body.sourceId === 'string' ? body.sourceId : '');

    if (action === 'sync' || action === 'revoke') {
      if (!isProf) {
        sendJson(res, 403, { error: 'Action réservée au professeur authentifié.' });
        return;
      }
      const results = await fetchStudentResults(projectId, studentId, saToken);
      for (let attempt = 0; attempt < MAX_CAS_RETRIES; attempt += 1) {
        const cur =
          attempt === 0
            ? initialStudent
            : await fetchDoc(projectId, 'students', studentId, saToken);
        if (!cur.doc) {
          sendJson(res, 404, { error: 'Élève introuvable.' });
          return;
        }
        const xpMap = decodeXpMap(cur.doc.fields);
        if (action === 'revoke') {
          if (!type || !VALID_TYPES.has(type) || !sourceId) {
            sendJson(res, 400, { error: 'type et sourceId valides requis.' });
            return;
          }
          const key = `${type}:${sourceId}`;
          if (!xpMap[key]) {
            const totals = computeTotal(results, xpMap);
            sendJson(res, 200, { ok: true, removed: false, key, totalXp: totals.totalXp });
            return;
          }
          delete xpMap[key];
          const totals = computeTotal(results, xpMap);
          const committed = await commitStudentXp(
            projectId,
            studentId,
            saToken,
            totals.totalXp,
            xpMap,
            nowIso,
            cur.doc.updateTime
          );
          if (committed.committed) {
            sendJson(res, 200, { ok: true, removed: true, key, totalXp: totals.totalXp });
            return;
          }
          if (committed.status !== 409 && committed.status !== 400) break;
          continue;
        }

        const totals = computeTotal(results, xpMap);
        const committed = await commitStudentXp(
          projectId,
          studentId,
          saToken,
          totals.totalXp,
          xpMap,
          nowIso,
          cur.doc.updateTime
        );
        if (committed.committed) {
          sendJson(res, 200, { ok: true, totalXp: totals.totalXp });
          return;
        }
        if (committed.status !== 409 && committed.status !== 400) break;
      }
      sendJson(res, 409, { error: 'Conflit concurrent lors de la mise à jour XP.' });
      return;
    }

    if (action !== 'award' || !type || !VALID_TYPES.has(type) || !sourceId) {
      sendJson(res, 400, { error: 'Paramètres award XP invalides.' });
      return;
    }

    const studentSelfClaim =
      !isProf &&
      isRealAuthUid(studentUid, studentId) &&
      caller.uid === studentUid &&
      (type === 'lesson' || type === 'exercice' || type === 'evaluation');

    if (!isProf && !studentSelfClaim) {
      sendJson(res, 403, { error: 'Les élèves ne peuvent pas modifier leur total XP.' });
      return;
    }

    let verifiedTitle = typeof body.title === 'string' && body.title.trim() ? body.title.trim().slice(0, 140) : type;
    let verifiedLessonId: string | undefined;
    let scoreSur20: number | undefined;

    if (type === 'lesson') {
      const { doc } = await fetchDoc(projectId, 'lessons', sourceId, saToken);
      if (!doc || readStr(doc.fields, 'statut') !== 'publie') {
        sendJson(res, 400, { error: 'Leçon introuvable ou non publiée.' });
        return;
      }
      verifiedTitle = readStr(doc.fields, 'titre') || verifiedTitle;
      verifiedLessonId = sourceId;
    } else if (type === 'submission_bravo') {
      const { doc } = await fetchDoc(projectId, 'exercise_submissions', sourceId, saToken);
      if (
        !doc ||
        readStr(doc.fields, 'studentId') !== studentId ||
        readStr(doc.fields, 'statutValidation') !== 'valide' ||
        readStr(doc.fields, 'appreciationProf') !== 'bravo'
      ) {
        sendJson(res, 400, { error: 'Exercice déposé non validé avec « Bravo ».' });
        return;
      }
      verifiedTitle = readStr(doc.fields, 'lessonTitre') || readStr(doc.fields, 'fichier_nom') || verifiedTitle;
      verifiedLessonId = readStr(doc.fields, 'lessonId') || undefined;
    } else if (type === 'recherche') {
      const { doc } = await fetchDoc(projectId, 'recherches', sourceId, saToken);
      if (!doc || readStr(doc.fields, 'eleveId') !== studentId || readStr(doc.fields, 'statut') !== 'valide') {
        sendJson(res, 400, { error: 'Recherche non validée par le professeur.' });
        return;
      }
      verifiedTitle = readStr(doc.fields, 'lessonTitre') || 'Recherche validée';
      verifiedLessonId = readStr(doc.fields, 'lessonId') || undefined;
    } else if (type === 'atelier' || type === 'atelier_semaine') {
      const { doc } = await fetchDoc(projectId, 'ateliers', sourceId, saToken);
      if (
        !doc ||
        readStr(doc.fields, 'studentId') !== studentId ||
        readStr(doc.fields, 'statut') !== 'publie' ||
        (type === 'atelier_semaine' && !readBool(doc.fields, 'projetSemaine'))
      ) {
        sendJson(res, 400, { error: 'Atelier non validé.' });
        return;
      }
      verifiedTitle =
        type === 'atelier_semaine'
          ? `Projet de la semaine : ${readStr(doc.fields, 'titre') || 'Atelier'}`
          : readStr(doc.fields, 'titre') || 'Atelier';
    } else if (type === 'scratch') {
      const { doc } = await fetchDoc(projectId, 'scratch_projects', sourceId, saToken);
      if (!doc || readStr(doc.fields, 'studentId') !== studentId || readStr(doc.fields, 'statut') !== 'valide') {
        sendJson(res, 400, { error: 'Projet Scratch non validé.' });
        return;
      }
      verifiedTitle = readStr(doc.fields, 'titre') || 'Projet Scratch';
    } else if (type === 'exercice' || type === 'evaluation') {
      const { doc } = await fetchDoc(projectId, 'results', sourceId, saToken);
      if (!doc || readStr(doc.fields, 'studentId') !== studentId) {
        sendJson(res, 400, { error: 'Résultat introuvable pour cet élève.' });
        return;
      }
      scoreSur20 = readNum(doc.fields, 'score') ?? 0;
      verifiedTitle = readStr(doc.fields, 'titre') || verifiedTitle;
      verifiedLessonId = readStr(doc.fields, 'lessonId') || undefined;
    }

    const xp = resolveCanonicalXp(type, scoreSur20, type === 'prof_activity' ? Number(body.customXp) : undefined);
    if (!xp || xp <= 0) {
      sendJson(res, 400, { error: 'Activité non éligible aux XP.' });
      return;
    }

    const key = `${type}:${sourceId}`;
    const results = await fetchStudentResults(projectId, studentId, saToken);
    for (let attempt = 0; attempt < MAX_CAS_RETRIES; attempt += 1) {
      const cur =
        attempt === 0 ? initialStudent : await fetchDoc(projectId, 'students', studentId, saToken);
      if (!cur.doc) {
        sendJson(res, 404, { error: 'Élève introuvable.' });
        return;
      }
      const xpMap = decodeXpMap(cur.doc.fields);
      const alreadyInResults = results.some((r) => `${r.type}:${sanitizeId(r.id)}` === key);
      if (xpMap[key] || alreadyInResults) {
        const totals = computeTotal(results, xpMap);
        sendJson(res, 200, { ok: true, awarded: false, alreadyAwarded: true, key, totalXp: totals.totalXp });
        return;
      }

      const entry: XpActivityEntry = {
        key,
        type,
        title: verifiedTitle,
        xp,
        sourceId,
        ...(verifiedLessonId ? { lessonId: verifiedLessonId } : {}),
        awardedAt: nowIso,
        awardedBy: isProf ? 'prof' : 'server',
        ...(isRealAuthUid(studentUid, studentId) ? { uid: studentUid } : {}),
      };
      xpMap[key] = entry;
      const totals = computeTotal(results, xpMap);
      const committed = await commitStudentXp(
        projectId,
        studentId,
        saToken,
        totals.totalXp,
        xpMap,
        nowIso,
        cur.doc.updateTime
      );
      if (committed.committed) {
        sendJson(res, 200, { ok: true, awarded: true, alreadyAwarded: false, key, entry, totalXp: totals.totalXp });
        return;
      }
      if (committed.status !== 409 && committed.status !== 400) break;
    }
    sendJson(res, 409, { error: 'Conflit concurrent lors de l’attribution XP.' });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erreur interne XP';
    sendJson(res, 500, { error: `Erreur serveur XP : ${msg.slice(0, 140)}` });
  }
}
