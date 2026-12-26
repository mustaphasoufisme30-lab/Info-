import crypto from 'node:crypto';
import type { Result, XpActivityEntry } from '../types';
import {
  resolveFirebaseProjectId,
  verifyFirebaseIdToken,
  type AssistantServerDeps,
} from './assistantServer';
import {
  computeGameCategoryUnlocks,
  mergePermanentlyUnlockedCategories,
  sanitizeGameUnlockThresholds,
  sanitizeUnlockedGameCategories,
  validateGameUnlockThresholds,
  type GameUnlockThresholds,
} from './gamesUnlockLogic';
import {
  computeOfficialXpBreakdown,
  isRealFirebaseAuthUid,
  sanitizeXpActivitiesMap,
} from './xpLogic';

const MAX_CAS_RETRIES = 5;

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

export interface GamesUnlockServerResult {
  status: number;
  body: Record<string, unknown>;
}

export interface GamesUnlockServerDeps {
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

let cachedUnlockSaToken: { token: string; expiresAt: number; clientEmail: string } | null = null;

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
  return vals
    .map((v) => (typeof v?.stringValue === 'string' ? v.stringValue : ''))
    .filter((s) => s.length > 0);
}

function readThresholdsMap(
  fields: Record<string, FirestoreFieldValue> | undefined
): Record<string, number> | undefined {
  const raw = fields?.gameUnlockThresholds?.mapValue?.fields;
  if (!raw) return undefined;
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (v?.integerValue !== undefined) {
      const n = Number(v.integerValue);
      if (Number.isFinite(n)) out[k] = n;
    } else if (typeof v?.doubleValue === 'number' && Number.isFinite(v.doubleValue)) {
      out[k] = v.doubleValue;
    }
  }
  return out;
}

function encodeThresholdsMap(thresholds: GameUnlockThresholds): FirestoreFieldValue {
  const fields: Record<string, FirestoreFieldValue> = {};
  for (const [k, v] of Object.entries(thresholds)) {
    fields[k] = { integerValue: String(Math.round(v)) };
  }
  return { mapValue: { fields } };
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
    cachedUnlockSaToken &&
    cachedUnlockSaToken.clientEmail === clientEmail &&
    cachedUnlockSaToken.expiresAt > nowSec + 60
  ) {
    return cachedUnlockSaToken.token;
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
  cachedUnlockSaToken = {
    clientEmail,
    token: json.access_token,
    expiresAt: nowSec + Math.max(300, Number(json.expires_in ?? 3600)),
  };
  return json.access_token;
}

function isAllowedProf(
  caller: { uid: string; email?: string },
  studentUid: string,
  studentId: string,
  env: Record<string, string | undefined>
): boolean {
  const allowlistRaw = (env.PROF_ALLOWED_EMAILS || '').trim();
  if (allowlistRaw) {
    const list = allowlistRaw
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    return Boolean(caller.email && list.includes(caller.email.toLowerCase()));
  }
  if (studentId && isRealFirebaseAuthUid(studentUid, studentId) && caller.uid === studentUid) {
    return false;
  }
  return true;
}

async function fetchDoc(
  projectId: string,
  col: string,
  id: string,
  saToken: string,
  fetchFn: typeof fetch
): Promise<{ status: number; doc: FirestoreDocRaw | null }> {
  const res = await fetchFn(`${firestoreDocBase(projectId)}/${col}/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${saToken}` },
  });
  if (!res.ok) return { status: res.status, doc: null };
  return { status: 200, doc: (await res.json().catch(() => null)) as FirestoreDocRaw | null };
}

async function fetchStudentResults(
  projectId: string,
  studentId: string,
  saToken: string,
  fetchFn: typeof fetch
): Promise<Result[]> {
  const res = await fetchFn(`${firestoreDocBase(projectId)}:runQuery`, {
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
  const out: Result[] = [];
  for (const row of rows) {
    const d = row.document;
    const id = d?.name?.split('/').pop() || '';
    if (!id) continue;
    out.push({
      id,
      studentId: readStr(d?.fields, 'studentId'),
      score: readNum(d?.fields, 'score') ?? 0,
      date: readStr(d?.fields, 'date'),
      type: readStr(d?.fields, 'type') === 'evaluation' ? 'evaluation' : 'exercice',
      titre: readStr(d?.fields, 'titre'),
      lessonId: readStr(d?.fields, 'lessonId'),
    });
  }
  return out;
}

async function fetchSchoolThresholds(
  projectId: string,
  schoolCode: string,
  saToken: string,
  fetchFn: typeof fetch
): Promise<GameUnlockThresholds> {
  const primary = await fetchDoc(projectId, 'schools', 'ecole_principale', saToken, fetchFn);
  if (primary.doc) {
    const mapped = readThresholdsMap(primary.doc.fields);
    if (mapped) return sanitizeGameUnlockThresholds(mapped);
  }
  if (schoolCode) {
    const res = await fetchFn(`${firestoreDocBase(projectId)}:runQuery`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'schools' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'codeEcole' },
              op: 'EQUAL',
              value: { stringValue: schoolCode },
            },
          },
          limit: 1,
        },
      }),
    });
    if (res.ok) {
      const rows = (await res.json().catch(() => [])) as Array<{ document?: FirestoreDocRaw }>;
      const mapped = readThresholdsMap(rows[0]?.document?.fields);
      if (mapped) return sanitizeGameUnlockThresholds(mapped);
    }
  }
  return sanitizeGameUnlockThresholds(undefined);
}

async function commitUnlockedGameCategories(
  projectId: string,
  studentId: string,
  saToken: string,
  unlockedIds: string[],
  fetchFn: typeof fetch,
  updateTime?: string
): Promise<{ status: number; committed: boolean }> {
  // IMPORTANT: Update mask is strictly limited to unlockedGameCategories.
  // Games & unlock evaluation NEVER modify students.points or xpActivities.
  const write: Record<string, unknown> = {
    updateMask: { fieldPaths: ['unlockedGameCategories'] },
    update: {
      name: `projects/${projectId}/databases/(default)/documents/students/${studentId}`,
      fields: {
        unlockedGameCategories: {
          arrayValue: {
            values: unlockedIds.map((id) => ({ stringValue: id })),
          },
        },
      },
    },
  };
  if (updateTime) {
    write.currentDocument = { updateTime };
  }
  const res = await fetchFn(`${firestoreDocBase(projectId)}:commit`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ writes: [write] }),
  });
  return { status: res.status, committed: res.ok };
}

/**
 * Handles secure progressive game category unlocking and teacher-editable threshold updates.
 * - NEVER trusts client-supplied XP (`points`, `xp`, `officialXp`) or `unlockedGameCategories`.
 * - Reads official XP directly from Firestore (`results` + `xpActivities`).
 * - Enforces strict sequential unlocking (1 -> 2 -> 3 -> 4 -> 5 -> 6 -> 7 -> 8).
 * - Preserves already-unlocked categories permanently.
 */
export async function handleGamesUnlockRequest(
  rawBody: unknown,
  env: Record<string, string | undefined>,
  headers: Record<string, string | string[] | undefined>,
  deps: GamesUnlockServerDeps = {}
): Promise<GamesUnlockServerResult> {
  const fetchFn = deps.fetchFn ?? fetch;
  const nowFn = deps.nowFn ?? (() => new Date());
  const verifyFn = deps.verifyIdTokenFn ?? verifyFirebaseIdToken;
  const getSaFn = deps.getServiceAccountTokenFn ?? getServiceAccountToken;

  const now = nowFn();
  const projectId = resolveFirebaseProjectId(env);

  const authHeader = getHeader(headers, 'authorization');
  const idToken = authHeader.match(/^Bearer\s+(.+)$/i)?.[1]?.trim() ?? '';
  if (!idToken) {
    return {
      status: 401,
      body: { error: 'Authentification Firebase requise.' },
    };
  }

  const caller = await verifyFn(idToken, projectId, { fetchFn, nowFn });
  if (!caller) {
    return {
      status: 401,
      body: { error: 'Jeton Firebase invalide ou expiré.' },
    };
  }

  const body =
    rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody)
      ? (rawBody as Record<string, unknown>)
      : {};
  const action = typeof body.action === 'string' ? body.action.trim().toLowerCase() : 'sync';

  const saToken = await getSaFn(env, fetchFn, now);
  if (!saToken) {
    return {
      status: 503,
      body: {
        error: 'Compte de service serveur non configuré (FIREBASE_SERVICE_ACCOUNT_JSON manquant).',
        serverUnconfigured: true,
      },
    };
  }

  if (action === 'update_thresholds') {
    const isProf = isAllowedProf(caller, '', '', env);
    if (!isProf) {
      return {
        status: 403,
        body: { error: 'Seul un professeur autorisé peut modifier les seuils de déverrouillage.' },
      };
    }
    const validation = validateGameUnlockThresholds(body.thresholds);
    if (!validation.ok) {
      return { status: 400, body: { error: validation.error } };
    }
    const schoolIdRaw = typeof body.schoolId === 'string' ? body.schoolId.trim() : '';
    const schoolId = /^[a-zA-Z0-9_-]{1,128}$/.test(schoolIdRaw)
      ? schoolIdRaw
      : 'ecole_principale';

    const write = {
      updateMask: { fieldPaths: ['gameUnlockThresholds'] },
      update: {
        name: `projects/${projectId}/databases/(default)/documents/schools/${schoolId}`,
        fields: {
          gameUnlockThresholds: encodeThresholdsMap(validation.thresholds),
        },
      },
    };
    const commitRes = await fetchFn(`${firestoreDocBase(projectId)}:commit`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ writes: [write] }),
    });
    if (!commitRes.ok) {
      return { status: 502, body: { error: 'Impossible de sauvegarder les seuils XP.' } };
    }
    return {
      status: 200,
      body: { ok: true, schoolId, thresholds: validation.thresholds },
    };
  }

  if (action === 'reset_game_progress') {
    const isProf = isAllowedProf(caller, '', '', env);
    if (!isProf) {
      return {
        status: 403,
        body: {
          error:
            'Seul un professeur autorisé peut réinitialiser la progression de jeu d’un élève.',
        },
      };
    }
    const targetStudentId = typeof body.studentId === 'string' ? body.studentId.trim() : '';
    if (!targetStudentId || !/^[a-zA-Z0-9_-]{1,128}$/.test(targetStudentId)) {
      return { status: 400, body: { error: 'studentId invalide.' } };
    }

    const queryRes = await fetchFn(`${firestoreDocBase(projectId)}:runQuery`, {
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
      return {
        status: 502,
        body: { error: 'Impossible de lire les résultats de jeu à réinitialiser.' },
      };
    }

    const rows = (await queryRes.json().catch(() => [])) as Array<{ document?: FirestoreDocRaw }>;
    const docNames = rows
      .map((row) => row.document?.name)
      .filter(
        (name): name is string =>
          typeof name === 'string' && name.includes('/documents/game_results/')
      );

    // STRICT SEPARATION: Only delete documents inside game_results.
    // Never touch students.points, xpActivities, badges, results, or unlockedGameCategories.
    if (docNames.length > 0) {
      const BATCH_SIZE = 400;
      for (let i = 0; i < docNames.length; i += BATCH_SIZE) {
        const chunk = docNames.slice(i, i + BATCH_SIZE);
        const delRes = await fetchFn(`${firestoreDocBase(projectId)}:commit`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            writes: chunk.map((docName) => ({ delete: docName })),
          }),
        });
        if (!delRes.ok) {
          return {
            status: 502,
            body: { error: 'Échec partiel lors de la réinitialisation des résultats de jeu.' },
          };
        }
      }
    }

    return {
      status: 200,
      body: {
        ok: true,
        studentId: targetStudentId,
        deletedCount: docNames.length,
      },
    };
  }

  if (action === 'delete_all_game_history') {
    const isProf = isAllowedProf(caller, '', '', env);
    if (!isProf) {
      return {
        status: 403,
        body: {
          error:
            "Seul un professeur autorisé peut supprimer tout l'historique des jeux et défis.",
        },
      };
    }

    const queryRes = await fetchFn(`${firestoreDocBase(projectId)}:runQuery`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'game_results' }],
        },
      }),
    });
    if (!queryRes.ok) {
      return {
        status: 502,
        body: { error: "Impossible de lire l'historique des jeux à supprimer." },
      };
    }

    const rows = (await queryRes.json().catch(() => [])) as Array<{ document?: FirestoreDocRaw }>;
    const docNames = rows
      .map((row) => row.document?.name)
      .filter(
        (name): name is string =>
          typeof name === 'string' && name.includes('/documents/game_results/')
      );

    // STRICT SEPARATION: Only delete documents inside game_results.
    // Never touch students, results, notes_informatique, official XP, exercises, lessons, or thresholds.
    if (docNames.length > 0) {
      const BATCH_SIZE = 400;
      for (let i = 0; i < docNames.length; i += BATCH_SIZE) {
        const chunk = docNames.slice(i, i + BATCH_SIZE);
        const delRes = await fetchFn(`${firestoreDocBase(projectId)}:commit`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            writes: chunk.map((docName) => ({ delete: docName })),
          }),
        });
        if (!delRes.ok) {
          return {
            status: 502,
            body: { error: "Échec partiel lors de la suppression de l'historique des jeux." },
          };
        }
      }
    }

    return {
      status: 200,
      body: {
        ok: true,
        deletedCount: docNames.length,
      },
    };
  }

  // Default action: 'sync' — read official XP from Firestore and persist newly unlocked categories
  const studentId = typeof body.studentId === 'string' ? body.studentId.trim() : '';
  if (!studentId || !/^[a-zA-Z0-9_-]{1,128}$/.test(studentId)) {
    return { status: 400, body: { error: 'studentId invalide.' } };
  }

  const initialStudent = await fetchDoc(projectId, 'students', studentId, saToken, fetchFn);
  if (!initialStudent.doc) {
    return { status: 404, body: { error: 'Élève introuvable.' } };
  }

  const studentUid = readStr(initialStudent.doc.fields, 'firebaseUid');
  const isProf = isAllowedProf(caller, studentUid, studentId, env);
  const isOwnStudent =
    isRealFirebaseAuthUid(studentUid, studentId) && caller.uid === studentUid;

  if (!isProf && !isOwnStudent) {
    return {
      status: 403,
      body: { error: 'Accès refusé pour synchroniser ce compte élève.' },
    };
  }

  const schoolCode = readStr(initialStudent.doc.fields, 'codeEcole');
  const [results, thresholds] = await Promise.all([
    fetchStudentResults(projectId, studentId, saToken, fetchFn),
    fetchSchoolThresholds(projectId, schoolCode, saToken, fetchFn),
  ]);

  for (let attempt = 0; attempt < MAX_CAS_RETRIES; attempt += 1) {
    const cur =
      attempt === 0
        ? initialStudent
        : await fetchDoc(projectId, 'students', studentId, saToken, fetchFn);
    if (!cur.doc) {
      return { status: 404, body: { error: 'Élève introuvable.' } };
    }

    const xpMap = readXpActivitiesFromRaw(cur.doc.fields);
    const officialBreakdown = computeOfficialXpBreakdown({
      studentId,
      results,
      xpActivities: xpMap,
    });
    const persistedUnlockedIds = sanitizeUnlockedGameCategories(
      readStringArray(cur.doc.fields, 'unlockedGameCategories')
    );

    const evaluation = computeGameCategoryUnlocks({
      officialXp: officialBreakdown.totalXp,
      thresholds,
      persistedUnlockedIds,
    });

    if (!evaluation.needsPersistenceSync) {
      return {
        status: 200,
        body: {
          ok: true,
          persisted: false,
          officialXp: evaluation.officialXp,
          thresholds: evaluation.thresholds,
          unlockedIds: evaluation.unlockedIds,
          newlyUnlockedIds: [],
          unlockedCount: evaluation.unlockedCount,
          nextLockedCategoryId: evaluation.nextLockedCategory?.id ?? null,
        },
      };
    }

    const nextUnlocked = mergePermanentlyUnlockedCategories(
      persistedUnlockedIds,
      evaluation.newlyUnlockedIds
    );
    const commit = await commitUnlockedGameCategories(
      projectId,
      studentId,
      saToken,
      nextUnlocked,
      fetchFn,
      cur.doc.updateTime
    );
    if (commit.committed) {
      return {
        status: 200,
        body: {
          ok: true,
          persisted: true,
          officialXp: evaluation.officialXp,
          thresholds: evaluation.thresholds,
          unlockedIds: nextUnlocked,
          newlyUnlockedIds: evaluation.newlyUnlockedIds,
          unlockedCount: nextUnlocked.length,
          nextLockedCategoryId: evaluation.nextLockedCategory?.id ?? null,
        },
      };
    }
    if (commit.status !== 409 && commit.status !== 400) break;
  }

  return {
    status: 409,
    body: { error: 'Conflit concurrent lors de la mise à jour des catégories débloquées.' },
  };
}
