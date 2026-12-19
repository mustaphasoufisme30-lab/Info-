import crypto from 'node:crypto';
import type { Result, XpActivityEntry, XpActivityType } from '../types';
import {
  resolveFirebaseProjectId,
  verifyFirebaseIdToken,
  type AssistantServerDeps,
} from './assistantServer';
import {
  applyXpActivityAward,
  buildXpActivityKey,
  computeOfficialXpBreakdown,
  isRealFirebaseAuthUid,
  revokeXpActivity,
  sanitizeActivityIdPart,
  sanitizeXpActivitiesMap,
} from './xpLogic';

const MAX_CAS_RETRIES = 5;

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

interface FirestoreFieldValue {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
  nullValue?: null;
  mapValue?: { fields?: Record<string, FirestoreFieldValue> };
}

interface FirestoreDocRaw {
  name?: string;
  updateTime?: string;
  fields?: Record<string, FirestoreFieldValue>;
}

export interface XpServerResult {
  status: number;
  body: Record<string, unknown>;
}

export interface XpServerDeps {
  fetchFn?: typeof fetch;
  nowFn?: () => Date;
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

let cachedXpSaToken: { token: string; expiresAt: number; clientEmail: string } | null = null;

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

function firestoreDocBase(projectId: string): string {
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/(default)/documents`;
}

function readStr(fields: Record<string, FirestoreFieldValue> | undefined, key: string): string {
  const val = fields?.[key]?.stringValue;
  return typeof val === 'string' ? val : '';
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

function readXpActivitiesFromRaw(
  fields: Record<string, FirestoreFieldValue> | undefined
): Record<string, XpActivityEntry> {
  const mapFields = fields?.xpActivities?.mapValue?.fields;
  if (!mapFields) return {};
  const decoded: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(mapFields)) {
    const entryFields = v?.mapValue?.fields;
    if (!entryFields) continue;
    decoded[k] = {
      key: readStr(entryFields, 'key') || k,
      type: readStr(entryFields, 'type'),
      title: readStr(entryFields, 'title'),
      xp: readNum(entryFields, 'xp') ?? 0,
      sourceId: readStr(entryFields, 'sourceId'),
      lessonId: readStr(entryFields, 'lessonId') || undefined,
      awardedAt: readStr(entryFields, 'awardedAt'),
      awardedBy: readStr(entryFields, 'awardedBy') || 'server',
      uid: readStr(entryFields, 'uid') || undefined,
    };
  }
  return sanitizeXpActivitiesMap(decoded);
}

function encodeXpActivitiesToRaw(
  map: Record<string, XpActivityEntry>
): FirestoreFieldValue {
  const fields: Record<string, FirestoreFieldValue> = {};
  for (const [k, entry] of Object.entries(map)) {
    const entryFields: Record<string, FirestoreFieldValue> = {
      key: { stringValue: entry.key },
      type: { stringValue: entry.type },
      title: { stringValue: entry.title },
      xp: { doubleValue: entry.xp },
      sourceId: { stringValue: entry.sourceId },
      awardedAt: { stringValue: entry.awardedAt },
      awardedBy: { stringValue: entry.awardedBy },
    };
    if (entry.lessonId) entryFields.lessonId = { stringValue: entry.lessonId };
    if (entry.uid) entryFields.uid = { stringValue: entry.uid };
    fields[k] = { mapValue: { fields: entryFields } };
  }
  return { mapValue: { fields } };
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
    cachedXpSaToken &&
    cachedXpSaToken.clientEmail === clientEmail &&
    cachedXpSaToken.expiresAt > nowSec + 60
  ) {
    return cachedXpSaToken.token;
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

  cachedXpSaToken = {
    clientEmail,
    token: json.access_token,
    expiresAt: nowSec + Math.max(300, Number(json.expires_in ?? 3600)),
  };
  return json.access_token;
}

function isAllowedProfCaller(
  caller: { uid: string; email?: string },
  studentDocUid: string,
  studentId: string,
  env: Record<string, string | undefined>
): boolean {
  // Si une liste blanche d'e-mails professeur est configurée, l'appliquer strictement.
  const allowlistRaw = (env.PROF_ALLOWED_EMAILS || '').trim();
  if (allowlistRaw) {
    const allowed = allowlistRaw
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    return Boolean(caller.email && allowed.includes(caller.email.toLowerCase()));
  }
  // Sinon, tout utilisateur non-anonyme qui n'est pas l'UID d'un élève lié est considéré prof
  // (cohérent avec firestore.rules actuel tant que les comptes élèves Firebase ne sont pas activés).
  if (isRealFirebaseAuthUid(studentDocUid, studentId) && caller.uid === studentDocUid) {
    return false;
  }
  return true;
}

async function fetchDoc(
  projectId: string,
  collectionPath: string,
  docId: string,
  authToken: string,
  fetchFn: typeof fetch
): Promise<{ status: number; doc: FirestoreDocRaw | null }> {
  const res = await fetchFn(
    `${firestoreDocBase(projectId)}/${collectionPath}/${encodeURIComponent(docId)}`,
    { headers: { Authorization: `Bearer ${authToken}` } }
  );
  if (!res.ok) return { status: res.status, doc: null };
  const doc = (await res.json().catch(() => null)) as FirestoreDocRaw | null;
  return { status: 200, doc };
}

async function fetchStudentResults(
  projectId: string,
  studentId: string,
  authToken: string,
  fetchFn: typeof fetch
): Promise<Result[]> {
  const res = await fetchFn(`${firestoreDocBase(projectId)}:runQuery`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${authToken}`,
      'Content-Type': 'application/json',
    },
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
  const out: Result[] = [];
  for (const row of rows) {
    const doc = row.document;
    if (!doc?.name) continue;
    const id = doc.name.split('/').pop() || '';
    if (!id) continue;
    const rawType = readStr(doc.fields, 'type');
    out.push({
      id,
      studentId: readStr(doc.fields, 'studentId'),
      lessonId: readStr(doc.fields, 'lessonId'),
      titre: readStr(doc.fields, 'titre') || undefined,
      type: rawType === 'evaluation' ? 'evaluation' : 'exercice',
      score: readNum(doc.fields, 'score') ?? 0,
      date: readStr(doc.fields, 'date'),
    });
  }
  return out;
}

async function commitStudentXp(
  projectId: string,
  studentId: string,
  authToken: string,
  fetchFn: typeof fetch,
  payload: {
    points: number;
    xpActivities: Record<string, XpActivityEntry>;
    nowIso: string;
  },
  expectedUpdateTime?: string
): Promise<{ status: number; committed: boolean }> {
  const docName = `projects/${projectId}/databases/(default)/documents/students/${studentId}`;
  const write: Record<string, unknown> = {
    updateMask: {
      fieldPaths: ['points', 'xpActivities', 'derniereActivite'],
    },
    update: {
      name: docName,
      fields: {
        points: { doubleValue: payload.points },
        xpActivities: encodeXpActivitiesToRaw(payload.xpActivities),
        derniereActivite: { stringValue: payload.nowIso },
      },
    },
  };
  if (expectedUpdateTime) {
    write.currentDocument = { updateTime: expectedUpdateTime };
  }
  const res = await fetchFn(`${firestoreDocBase(projectId)}:commit`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${authToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ writes: [write] }),
  });
  return { status: res.status, committed: res.ok };
}

async function verifySourceActivity(params: {
  projectId: string;
  authToken: string;
  fetchFn: typeof fetch;
  studentId: string;
  type: XpActivityType;
  sourceId: string;
}): Promise<
  | {
      ok: true;
      title: string;
      lessonId?: string;
      scoreSur20?: number;
      appreciationProf?: '' | 'bravo' | 'a_refaire';
    }
  | { ok: false; status: number; error: string }
> {
  const { projectId, authToken, fetchFn, studentId, type, sourceId } = params;

  switch (type) {
    case 'lesson': {
      const { doc } = await fetchDoc(projectId, 'lessons', sourceId, authToken, fetchFn);
      if (!doc || readStr(doc.fields, 'statut') !== 'publie') {
        return { ok: false, status: 400, error: 'Leçon introuvable ou non publiée.' };
      }
      return { ok: true, title: readStr(doc.fields, 'titre') || 'Leçon validée', lessonId: sourceId };
    }
    case 'submission_bravo': {
      const { doc } = await fetchDoc(projectId, 'exercise_submissions', sourceId, authToken, fetchFn);
      if (!doc) return { ok: false, status: 404, error: 'Exercice déposé introuvable.' };
      if (readStr(doc.fields, 'studentId') !== studentId) {
        return { ok: false, status: 403, error: 'Cet exercice ne correspond pas à cet élève.' };
      }
      if (
        readStr(doc.fields, 'statutValidation') !== 'valide' ||
        readStr(doc.fields, 'appreciationProf') !== 'bravo'
      ) {
        return {
          ok: false,
          status: 400,
          error: 'XP attribués uniquement lorsque le professeur valide avec « Bravo ».',
        };
      }
      return {
        ok: true,
        title: readStr(doc.fields, 'lessonTitre') || readStr(doc.fields, 'fichier_nom') || 'Exercice déposé',
        lessonId: readStr(doc.fields, 'lessonId') || undefined,
        appreciationProf: 'bravo',
      };
    }
    case 'recherche': {
      const { doc } = await fetchDoc(projectId, 'recherches', sourceId, authToken, fetchFn);
      if (!doc) return { ok: false, status: 404, error: 'Recherche introuvable.' };
      if (readStr(doc.fields, 'eleveId') !== studentId) {
        return { ok: false, status: 403, error: 'Cette recherche ne correspond pas à cet élève.' };
      }
      if (readStr(doc.fields, 'statut') !== 'valide') {
        return { ok: false, status: 400, error: 'La recherche doit être validée par le professeur.' };
      }
      return {
        ok: true,
        title: readStr(doc.fields, 'lessonTitre') || 'Recherche validée',
        lessonId: readStr(doc.fields, 'lessonId') || undefined,
      };
    }
    case 'atelier':
    case 'atelier_semaine': {
      const { doc } = await fetchDoc(projectId, 'ateliers', sourceId, authToken, fetchFn);
      if (!doc) return { ok: false, status: 404, error: 'Atelier introuvable.' };
      if (readStr(doc.fields, 'studentId') !== studentId) {
        return { ok: false, status: 403, error: 'Cet atelier ne correspond pas à cet élève.' };
      }
      if (readStr(doc.fields, 'statut') !== 'publie') {
        return { ok: false, status: 400, error: 'L’atelier doit être validé et publié.' };
      }
      if (type === 'atelier_semaine' && !readBool(doc.fields, 'projetSemaine')) {
        return { ok: false, status: 400, error: 'Cet atelier n’est pas élu Projet de la semaine.' };
      }
      const baseTitle = readStr(doc.fields, 'titre') || 'Atelier';
      return {
        ok: true,
        title: type === 'atelier_semaine' ? `Projet de la semaine : ${baseTitle}` : baseTitle,
      };
    }
    case 'scratch': {
      const { doc } = await fetchDoc(projectId, 'scratch_projects', sourceId, authToken, fetchFn);
      if (!doc) return { ok: false, status: 404, error: 'Projet Scratch introuvable.' };
      if (readStr(doc.fields, 'studentId') !== studentId) {
        return { ok: false, status: 403, error: 'Ce projet Scratch ne correspond pas à cet élève.' };
      }
      if (readStr(doc.fields, 'statut') !== 'valide') {
        return { ok: false, status: 400, error: 'Le projet Scratch doit être validé par le professeur.' };
      }
      return { ok: true, title: readStr(doc.fields, 'titre') || 'Projet Scratch' };
    }
    case 'exercice':
    case 'evaluation': {
      const { doc } = await fetchDoc(projectId, 'results', sourceId, authToken, fetchFn);
      if (!doc) return { ok: false, status: 404, error: 'Résultat introuvable.' };
      if (readStr(doc.fields, 'studentId') !== studentId) {
        return { ok: false, status: 403, error: 'Ce résultat ne correspond pas à cet élève.' };
      }
      return {
        ok: true,
        title: readStr(doc.fields, 'titre') || (type === 'evaluation' ? 'Évaluation' : 'Exercice corrigé'),
        lessonId: readStr(doc.fields, 'lessonId') || undefined,
        scoreSur20: readNum(doc.fields, 'score') ?? 0,
      };
    }
    case 'prof_activity':
      return { ok: true, title: 'Activité validée par le professeur' };
    default:
      return { ok: false, status: 400, error: 'Type d’activité XP inconnu.' };
  }
}

export async function handleXpAwardRequest(
  rawBody: unknown,
  env: Record<string, string | undefined> = process.env,
  headers: Record<string, string | string[] | undefined> = {},
  deps: XpServerDeps = {}
): Promise<XpServerResult> {
  const fetchFn = deps.fetchFn ?? fetch;
  const nowFn = deps.nowFn ?? (() => new Date());
  const now = nowFn();
  const nowIso = now.toISOString();
  const projectId = resolveFirebaseProjectId(env);

  const authHeader = getHeader(headers, 'authorization');
  const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
  const idToken = bearerMatch?.[1]?.trim() ?? '';
  if (!idToken) {
    return {
      status: 401,
      body: { error: 'Authentification Firebase requise pour modifier les XP officiels.' },
    };
  }

  const verifyFn = deps.verifyIdTokenFn ?? verifyFirebaseIdToken;
  const caller = await verifyFn(idToken, projectId, { fetchFn, nowFn });
  if (!caller) {
    return {
      status: 401,
      body: { error: 'Jeton Firebase invalide ou expiré.' },
    };
  }

  const body =
    rawBody && typeof rawBody === 'object' ? (rawBody as Record<string, unknown>) : {};
  const action = typeof body.action === 'string' ? body.action.trim().toLowerCase() : 'award';
  const studentId = typeof body.studentId === 'string' ? body.studentId.trim() : '';
  if (!studentId || !/^[a-zA-Z0-9_-]{1,128}$/.test(studentId)) {
    return { status: 400, body: { error: 'studentId invalide.' } };
  }

  const getSaFn = deps.getServiceAccountTokenFn ?? getServiceAccountToken;
  const saToken = await getSaFn(env, fetchFn, now);
  if (!saToken) {
    return {
      status: 503,
      body: {
        error:
          'Compte de service serveur non configuré (FIREBASE_SERVICE_ACCOUNT_JSON requis pour les écritures XP serveur).',
        serverUnconfigured: true,
      },
    };
  }

  const initialStudent = await fetchDoc(projectId, 'students', studentId, saToken, fetchFn);
  if (initialStudent.status === 404 || !initialStudent.doc) {
    return { status: 404, body: { error: 'Élève introuvable.' } };
  }

  const studentDocUid = readStr(initialStudent.doc.fields, 'firebaseUid');
  const isProfCaller = isAllowedProfCaller(caller, studentDocUid, studentId, env);

  if (action === 'sync' || action === 'revoke') {
    if (!isProfCaller) {
      return {
        status: 403,
        body: { error: 'Seul le professeur authentifié peut synchroniser ou révoquer des XP.' },
      };
    }
  }

  const activityTypeRaw = typeof body.type === 'string' ? body.type.trim() : '';
  const sourceId = sanitizeActivityIdPart(typeof body.sourceId === 'string' ? body.sourceId : '');

  if (action === 'award') {
    if (!VALID_TYPES.has(activityTypeRaw as XpActivityType)) {
      return { status: 400, body: { error: 'Type d’activité pédagogique invalide.' } };
    }
    const activityType = activityTypeRaw as XpActivityType;
    if (!sourceId) {
      return { status: 400, body: { error: 'Identifiant unique d’activité requis (sourceId).' } };
    }

    // Les élèves authentifiés ne peuvent jamais valider une activité prof ni s'attribuer des XP libres
    const isStudentSelfClaim =
      !isProfCaller &&
      isRealFirebaseAuthUid(studentDocUid, studentId) &&
      caller.uid === studentDocUid &&
      (activityType === 'lesson' || activityType === 'exercice' || activityType === 'evaluation');

    if (!isProfCaller && !isStudentSelfClaim) {
      return {
        status: 403,
        body: { error: 'Action non autorisée : les élèves ne peuvent pas modifier leur total XP.' },
      };
    }

    const verifiedSource = await verifySourceActivity({
      projectId,
      authToken: saToken,
      fetchFn,
      studentId,
      type: activityType,
      sourceId,
    });
    if (!verifiedSource.ok) {
      return { status: verifiedSource.status, body: { error: verifiedSource.error } };
    }

    const results = await fetchStudentResults(projectId, studentId, saToken, fetchFn);
    const customTitle =
      typeof body.title === 'string' && body.title.trim()
        ? body.title.trim().slice(0, 140)
        : verifiedSource.title;

    for (let attempt = 0; attempt < MAX_CAS_RETRIES; attempt += 1) {
      const currentFetch =
        attempt === 0
          ? initialStudent
          : await fetchDoc(projectId, 'students', studentId, saToken, fetchFn);
      if (!currentFetch.doc) {
        return { status: 404, body: { error: 'Élève introuvable.' } };
      }

      const existingMap = readXpActivitiesFromRaw(currentFetch.doc.fields);
      const decision = applyXpActivityAward({
        studentId,
        studentUid: isRealFirebaseAuthUid(studentDocUid, studentId) ? studentDocUid : undefined,
        results,
        existingXpActivities: existingMap,
        type: activityType,
        sourceId,
        title: customTitle,
        lessonId: verifiedSource.lessonId,
        scoreSur20: verifiedSource.scoreSur20,
        customXp: activityType === 'prof_activity' ? Number(body.customXp) : undefined,
        validated: true,
        appreciationProf: verifiedSource.appreciationProf,
        awardedBy: isProfCaller ? 'prof' : 'server',
        nowIso,
      });

      if (decision.alreadyAwarded) {
        return {
          status: 200,
          body: {
            ok: true,
            awarded: false,
            alreadyAwarded: true,
            key: decision.key,
            totalXp: decision.nextTotalXp,
          },
        };
      }

      if (!decision.awarded) {
        return {
          status: 400,
          body: { ok: false, awarded: false, error: decision.reason || 'Activité non éligible.' },
        };
      }

      const commitRes = await commitStudentXp(
        projectId,
        studentId,
        saToken,
        fetchFn,
        {
          points: decision.nextTotalXp,
          xpActivities: decision.nextXpActivities,
          nowIso,
        },
        currentFetch.doc.updateTime
      );
      if (commitRes.committed) {
        return {
          status: 200,
          body: {
            ok: true,
            awarded: true,
            alreadyAwarded: false,
            key: decision.key,
            entry: decision.entry,
            totalXp: decision.nextTotalXp,
          },
        };
      }
      if (commitRes.status !== 409 && commitRes.status !== 400) {
        return {
          status: commitRes.status || 502,
          body: { error: 'Échec de l’enregistrement sécurisé des XP dans Firestore.' },
        };
      }
    }

    return {
      status: 409,
      body: { error: 'Conflit concurrent lors de la mise à jour des XP. Réessaie.' },
    };
  }

  if (action === 'revoke') {
    if (!VALID_TYPES.has(activityTypeRaw as XpActivityType) || !sourceId) {
      return { status: 400, body: { error: 'type et sourceId valides requis.' } };
    }
    const results = await fetchStudentResults(projectId, studentId, saToken, fetchFn);
    for (let attempt = 0; attempt < MAX_CAS_RETRIES; attempt += 1) {
      const currentFetch =
        attempt === 0
          ? initialStudent
          : await fetchDoc(projectId, 'students', studentId, saToken, fetchFn);
      if (!currentFetch.doc) return { status: 404, body: { error: 'Élève introuvable.' } };

      const existingMap = readXpActivitiesFromRaw(currentFetch.doc.fields);
      const rev = revokeXpActivity({
        studentId,
        results,
        existingXpActivities: existingMap,
        type: activityTypeRaw as XpActivityType,
        sourceId,
      });

      if (!rev.removed) {
        return {
          status: 200,
          body: { ok: true, removed: false, key: rev.key, totalXp: rev.nextTotalXp },
        };
      }

      const commitRes = await commitStudentXp(
        projectId,
        studentId,
        saToken,
        fetchFn,
        { points: rev.nextTotalXp, xpActivities: rev.nextXpActivities, nowIso },
        currentFetch.doc.updateTime
      );
      if (commitRes.committed) {
        return {
          status: 200,
          body: {
            ok: true,
            removed: true,
            key: buildXpActivityKey(activityTypeRaw as XpActivityType, sourceId),
            totalXp: rev.nextTotalXp,
          },
        };
      }
      if (commitRes.status !== 409 && commitRes.status !== 400) {
        return { status: commitRes.status || 502, body: { error: 'Échec de la révocation XP.' } };
      }
    }
    return { status: 409, body: { error: 'Conflit concurrent lors de la révocation XP.' } };
  }

  if (action === 'sync') {
    const results = await fetchStudentResults(projectId, studentId, saToken, fetchFn);
    for (let attempt = 0; attempt < MAX_CAS_RETRIES; attempt += 1) {
      const currentFetch =
        attempt === 0
          ? initialStudent
          : await fetchDoc(projectId, 'students', studentId, saToken, fetchFn);
      if (!currentFetch.doc) return { status: 404, body: { error: 'Élève introuvable.' } };

      const existingMap = readXpActivitiesFromRaw(currentFetch.doc.fields);
      const breakdown = computeOfficialXpBreakdown({
        studentId,
        results,
        xpActivities: existingMap,
      });
      const commitRes = await commitStudentXp(
        projectId,
        studentId,
        saToken,
        fetchFn,
        { points: breakdown.totalXp, xpActivities: existingMap, nowIso },
        currentFetch.doc.updateTime
      );
      if (commitRes.committed) {
        return {
          status: 200,
          body: {
            ok: true,
            totalXp: breakdown.totalXp,
            legacyResultsXp: breakdown.legacyResultsXp,
            validatedActivitiesXp: breakdown.validatedActivitiesXp,
            activityCount: breakdown.activityCount,
          },
        };
      }
      if (commitRes.status !== 409 && commitRes.status !== 400) {
        return { status: commitRes.status || 502, body: { error: 'Échec de la synchronisation XP.' } };
      }
    }
    return { status: 409, body: { error: 'Conflit concurrent lors de la synchronisation XP.' } };
  }

  return { status: 400, body: { error: 'Action XP inconnue.' } };
}
