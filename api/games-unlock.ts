import crypto from 'node:crypto';

type GameCategoryId =
  | 'culture'
  | 'html_css'
  | 'scratch'
  | 'python'
  | 'excel'
  | 'robotique'
  | 'cybersecurite'
  | 'logique';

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
  arrayValue?: { values?: FirestoreFieldValue[] };
  mapValue?: { fields?: Record<string, FirestoreFieldValue> };
}

interface FirestoreDocRaw {
  name?: string;
  updateTime?: string;
  fields?: Record<string, FirestoreFieldValue>;
}

const ORDERED_CATEGORIES: Array<{ id: GameCategoryId; order: number; title: string; defaultThreshold: number }> = [
  { id: 'culture', order: 1, title: 'Culture informatique', defaultThreshold: 40 },
  { id: 'html_css', order: 2, title: 'Défis HTML/CSS', defaultThreshold: 60 },
  { id: 'scratch', order: 3, title: 'Défis Scratch', defaultThreshold: 80 },
  { id: 'python', order: 4, title: 'Défis Python', defaultThreshold: 240 },
  { id: 'excel', order: 5, title: 'Défis Excel', defaultThreshold: 160 },
  { id: 'robotique', order: 6, title: 'Robotique', defaultThreshold: 120 },
  { id: 'cybersecurite', order: 7, title: 'Cybersécurité', defaultThreshold: 400 },
  { id: 'logique', order: 8, title: 'Logique et algorithmes', defaultThreshold: 320 },
];

const VALID_IDS = new Set<string>(ORDERED_CATEGORIES.map((c) => c.id));
const MAX_CAS_RETRIES = 5;
const MIN_XP = 0;
const MAX_XP = 50_000;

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

function readStringArray(
  fields: Record<string, FirestoreFieldValue> | undefined,
  key: string
): string[] {
  const vals = fields?.[key]?.arrayValue?.values;
  if (!Array.isArray(vals)) return [];
  return vals.map((v) => (typeof v?.stringValue === 'string' ? v.stringValue : '')).filter(Boolean);
}

function defaultThresholds(): Record<GameCategoryId, number> {
  return {
    culture: 40,
    html_css: 60,
    scratch: 80,
    python: 240,
    excel: 160,
    robotique: 120,
    cybersecurite: 400,
    logique: 320,
  };
}

function sanitizeThresholds(raw: Record<string, number> | undefined): Record<GameCategoryId, number> {
  const out = defaultThresholds();
  if (!raw) return out;
  for (const c of ORDERED_CATEGORIES) {
    const v = raw[c.id];
    if (typeof v === 'number' && Number.isFinite(v)) {
      out[c.id] = Math.min(MAX_XP, Math.max(MIN_XP, Math.round(v)));
    }
  }
  return out;
}

function validateThresholds(
  raw: unknown
): { ok: true; thresholds: Record<GameCategoryId, number> } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Format des seuils XP invalide.' };
  }
  const src = raw as Record<string, unknown>;
  const out = defaultThresholds();
  for (const c of ORDERED_CATEGORIES) {
    if (!Object.prototype.hasOwnProperty.call(src, c.id)) continue;
    const rawVal = src[c.id];
    const num = typeof rawVal === 'string' ? Number(rawVal.trim()) : Number(rawVal);
    if (typeof rawVal === 'boolean' || rawVal === null || rawVal === '' || !Number.isFinite(num) || !Number.isInteger(num)) {
      return { ok: false, error: `Seuil entier invalide pour ${c.order}. ${c.title}.` };
    }
    if (num < MIN_XP || num > MAX_XP) {
      return { ok: false, error: `Seuil hors limites (${MIN_XP}..${MAX_XP}) pour ${c.order}. ${c.title}.` };
    }
    out[c.id] = num;
  }
  return { ok: true, thresholds: out };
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
  if (cachedSaToken && cachedSaToken.clientEmail === clientEmail && cachedSaToken.expiresAt > nowSec + 60) {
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
  const json = (await resp.json().catch(() => ({}))) as { access_token?: string; expires_in?: number };
  if (!json.access_token) return null;
  cachedSaToken = {
    clientEmail,
    token: json.access_token,
    expiresAt: nowSec + Math.max(300, Number(json.expires_in ?? 3600)),
  };
  return json.access_token;
}

function isAllowedProf(caller: { uid: string; email?: string }, studentUid: string, studentId: string): boolean {
  const allowlistRaw = (process.env.PROF_ALLOWED_EMAILS || '').trim();
  if (allowlistRaw) {
    const list = allowlistRaw.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
    return Boolean(caller.email && list.includes(caller.email.toLowerCase()));
  }
  if (studentId && isRealAuthUid(studentUid, studentId) && caller.uid === studentUid) return false;
  return true;
}

function computeOfficialXpFromRaw(
  results: Array<{ id: string; type: 'exercice' | 'evaluation'; score: number }>,
  fields: Record<string, FirestoreFieldValue> | undefined
): number {
  const seen = new Set<string>();
  let total = 0;
  for (const r of results) {
    const s = roundXp(r.score);
    if (s <= 0) continue;
    const key = `${r.type}:${sanitizeId(r.id)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    total += s;
  }
  const xpFields = fields?.xpActivities?.mapValue?.fields;
  if (xpFields) {
    for (const [k, v] of Object.entries(xpFields)) {
      if (seen.has(k)) continue;
      const xp = roundXp(readNum(v?.mapValue?.fields, 'xp') ?? 0);
      if (xp <= 0) continue;
      seen.add(k);
      total += xp;
    }
  }
  return roundXp(total);
}

async function fetchDoc(projectId: string, col: string, id: string, saToken: string): Promise<{ status: number; doc: FirestoreDocRaw | null }> {
  const res = await fetch(`${firestoreDocBase(projectId)}/${col}/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${saToken}` },
  });
  if (!res.ok) return { status: res.status, doc: null };
  return { status: 200, doc: (await res.json().catch(() => null)) as FirestoreDocRaw | null };
}

async function fetchStudentResults(projectId: string, studentId: string, saToken: string): Promise<Array<{ id: string; type: 'exercice' | 'evaluation'; score: number }>> {
  const res = await fetch(`${firestoreDocBase(projectId)}:runQuery`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'results' }],
        where: { fieldFilter: { field: { fieldPath: 'studentId' }, op: 'EQUAL', value: { stringValue: studentId } } },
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

export default async function handler(req: ServerlessRequest, res: ServerlessResponse): Promise<void> {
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
    const projectId = resolveProjectId();
    const authHeader = getHeader(req.headers, 'authorization');
    const idToken = authHeader.match(/^Bearer\s+(.+)$/i)?.[1]?.trim() ?? '';
    if (!idToken) {
      sendJson(res, 401, { error: 'Authentification Firebase requise.' });
      return;
    }
    const caller = await verifyIdToken(idToken, projectId, now);
    if (!caller) {
      sendJson(res, 401, { error: 'Jeton Firebase invalide ou expiré.' });
      return;
    }

    const body = await readJsonBody(req);
    const action = typeof body.action === 'string' ? body.action.trim().toLowerCase() : 'sync';
    const saToken = await getSaToken(now);
    if (!saToken) {
      sendJson(res, 503, {
        error: 'Compte de service serveur non configuré (FIREBASE_SERVICE_ACCOUNT_JSON manquant).',
        serverUnconfigured: true,
      });
      return;
    }

    if (action === 'update_thresholds') {
      if (!isAllowedProf(caller, '', '')) {
        sendJson(res, 403, { error: 'Seul un professeur autorisé peut modifier les seuils.' });
        return;
      }
      const validation = validateThresholds(body.thresholds);
      if (!validation.ok) {
        sendJson(res, 400, { error: validation.error });
        return;
      }
      const schoolIdRaw = typeof body.schoolId === 'string' ? body.schoolId.trim() : '';
      const schoolId = /^[a-zA-Z0-9_-]{1,128}$/.test(schoolIdRaw) ? schoolIdRaw : 'ecole_principale';
      const fields: Record<string, FirestoreFieldValue> = {};
      for (const [k, v] of Object.entries(validation.thresholds)) {
        fields[k] = { integerValue: String(v) };
      }
      const commitRes = await fetch(`${firestoreDocBase(projectId)}:commit`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          writes: [
            {
              updateMask: { fieldPaths: ['gameUnlockThresholds'] },
              update: {
                name: `projects/${projectId}/databases/(default)/documents/schools/${schoolId}`,
                fields: { gameUnlockThresholds: { mapValue: { fields } } },
              },
            },
          ],
        }),
      });
      if (!commitRes.ok) {
        sendJson(res, 502, { error: 'Impossible de sauvegarder les seuils XP.' });
        return;
      }
      sendJson(res, 200, { ok: true, schoolId, thresholds: validation.thresholds });
      return;
    }

    if (action === 'reset_game_progress') {
      if (!isAllowedProf(caller, '', '')) {
        sendJson(res, 403, {
          error:
            'Seul un professeur autorisé peut réinitialiser la progression de jeu d’un élève.',
        });
        return;
      }
      const targetStudentId = typeof body.studentId === 'string' ? body.studentId.trim() : '';
      if (!targetStudentId || !/^[a-zA-Z0-9_-]{1,128}$/.test(targetStudentId)) {
        sendJson(res, 400, { error: 'studentId invalide.' });
        return;
      }
      const queryRes = await fetch(`${firestoreDocBase(projectId)}:runQuery`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: 'game_results' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'studentId' },
                op: 'EQUAL',
                value: { stringValue: targetStudentId },
              },
            },
          },
        }),
      });
      if (!queryRes.ok) {
        sendJson(res, 502, {
          error: 'Impossible de lire les résultats de jeu à réinitialiser.',
        });
        return;
      }
      const rows = (await queryRes.json().catch(() => [])) as Array<{ document?: FirestoreDocRaw }>;
      const docNames = rows
        .map((row) => row.document?.name)
        .filter(
          (name): name is string =>
            typeof name === 'string' && name.includes('/documents/game_results/')
        );

      if (docNames.length > 0) {
        const BATCH_SIZE = 400;
        for (let i = 0; i < docNames.length; i += BATCH_SIZE) {
          const chunk = docNames.slice(i, i + BATCH_SIZE);
          const delRes = await fetch(`${firestoreDocBase(projectId)}:commit`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ writes: chunk.map((docName) => ({ delete: docName })) }),
          });
          if (!delRes.ok) {
            sendJson(res, 502, {
              error: 'Échec lors de la réinitialisation des résultats de jeu.',
            });
            return;
          }
        }
      }
      sendJson(res, 200, {
        ok: true,
        studentId: targetStudentId,
        deletedCount: docNames.length,
      });
      return;
    }

    if (action === 'delete_all_game_history') {
      if (!isAllowedProf(caller, '', '')) {
        sendJson(res, 403, {
          error:
            "Seul un professeur autorisé peut supprimer tout l'historique des jeux et défis.",
        });
        return;
      }
      const queryRes = await fetch(`${firestoreDocBase(projectId)}:runQuery`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: 'game_results' }],
          },
        }),
      });
      if (!queryRes.ok) {
        sendJson(res, 502, {
          error: "Impossible de lire l'historique des jeux à supprimer.",
        });
        return;
      }
      const rows = (await queryRes.json().catch(() => [])) as Array<{ document?: FirestoreDocRaw }>;
      const docNames = rows
        .map((row) => row.document?.name)
        .filter(
          (name): name is string =>
            typeof name === 'string' && name.includes('/documents/game_results/')
        );

      // STRICT SEPARATION: Only delete documents inside game_results.
      if (docNames.length > 0) {
        const BATCH_SIZE = 400;
        for (let i = 0; i < docNames.length; i += BATCH_SIZE) {
          const chunk = docNames.slice(i, i + BATCH_SIZE);
          const delRes = await fetch(`${firestoreDocBase(projectId)}:commit`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ writes: chunk.map((docName) => ({ delete: docName })) }),
          });
          if (!delRes.ok) {
            sendJson(res, 502, {
              error: "Échec lors de la suppression de l'historique des jeux.",
            });
            return;
          }
        }
      }
      sendJson(res, 200, {
        ok: true,
        deletedCount: docNames.length,
      });
      return;
    }

    const studentId = typeof body.studentId === 'string' ? body.studentId.trim() : '';
    if (!studentId || !/^[a-zA-Z0-9_-]{1,128}$/.test(studentId)) {
      sendJson(res, 400, { error: 'studentId invalide.' });
      return;
    }

    const initialStudent = await fetchDoc(projectId, 'students', studentId, saToken);
    if (!initialStudent.doc) {
      sendJson(res, 404, { error: 'Élève introuvable.' });
      return;
    }
    const studentUid = readStr(initialStudent.doc.fields, 'firebaseUid');
    const isProf = isAllowedProf(caller, studentUid, studentId);
    const isOwnStudent = isRealAuthUid(studentUid, studentId) && caller.uid === studentUid;
    if (!isProf && !isOwnStudent) {
      sendJson(res, 403, { error: 'Accès refusé.' });
      return;
    }

    const schoolDoc = await fetchDoc(projectId, 'schools', 'ecole_principale', saToken);
    const rawMap = schoolDoc.doc?.fields?.gameUnlockThresholds?.mapValue?.fields;
    const numericMap: Record<string, number> = {};
    if (rawMap) {
      for (const [k, v] of Object.entries(rawMap)) {
        const n = v?.integerValue !== undefined ? Number(v.integerValue) : v?.doubleValue;
        if (typeof n === 'number' && Number.isFinite(n)) numericMap[k] = n;
      }
    }
    const thresholds = sanitizeThresholds(Object.keys(numericMap).length ? numericMap : undefined);
    const results = await fetchStudentResults(projectId, studentId, saToken);

    for (let attempt = 0; attempt < MAX_CAS_RETRIES; attempt += 1) {
      const cur = attempt === 0 ? initialStudent : await fetchDoc(projectId, 'students', studentId, saToken);
      if (!cur.doc) {
        sendJson(res, 404, { error: 'Élève introuvable.' });
        return;
      }
      const officialXp = computeOfficialXpFromRaw(results, cur.doc.fields);
      const persistedSet = new Set(
        readStringArray(cur.doc.fields, 'unlockedGameCategories').filter((id) => VALID_IDS.has(id))
      );

      let prevAllUnlocked = true;
      const unlockedIds: GameCategoryId[] = [];
      const newlyUnlockedIds: GameCategoryId[] = [];
      let nextLockedCategoryId: GameCategoryId | null = null;

      for (const c of ORDERED_CATEGORIES) {
        const already = persistedSet.has(c.id);
        const unlocked = already || (prevAllUnlocked && officialXp >= thresholds[c.id]);
        if (unlocked) {
          unlockedIds.push(c.id);
          if (!already) newlyUnlockedIds.push(c.id);
        } else {
          if (!nextLockedCategoryId) nextLockedCategoryId = c.id;
          prevAllUnlocked = false;
        }
      }

      if (newlyUnlockedIds.length === 0) {
        sendJson(res, 200, {
          ok: true,
          persisted: false,
          officialXp,
          thresholds,
          unlockedIds,
          newlyUnlockedIds: [],
          unlockedCount: unlockedIds.length,
          nextLockedCategoryId,
        });
        return;
      }

      const write: Record<string, unknown> = {
        updateMask: { fieldPaths: ['unlockedGameCategories'] },
        update: {
          name: `projects/${projectId}/databases/(default)/documents/students/${studentId}`,
          fields: {
            unlockedGameCategories: { arrayValue: { values: unlockedIds.map((id) => ({ stringValue: id })) } },
          },
        },
      };
      if (cur.doc.updateTime) write.currentDocument = { updateTime: cur.doc.updateTime };

      const commitRes = await fetch(`${firestoreDocBase(projectId)}:commit`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ writes: [write] }),
      });
      if (commitRes.ok) {
        sendJson(res, 200, {
          ok: true,
          persisted: true,
          officialXp,
          thresholds,
          unlockedIds,
          newlyUnlockedIds,
          unlockedCount: unlockedIds.length,
          nextLockedCategoryId,
        });
        return;
      }
      if (commitRes.status !== 409 && commitRes.status !== 400) break;
    }

    sendJson(res, 409, { error: 'Conflit concurrent lors de la mise à jour des catégories débloquées.' });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erreur interne';
    sendJson(res, 500, { error: `Erreur serveur déverrouillage : ${msg.slice(0, 140)}` });
  }
}
