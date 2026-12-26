import test from 'node:test';
import assert from 'node:assert/strict';
import { handleGamesUnlockRequest } from './gamesUnlockServer';

const STUDENT_UID = 'realFirebaseUid_student_1234567890';
const OTHER_STUDENT_UID = 'realFirebaseUid_other_0987654321';
const PROF_EMAIL = 'prof@example.com';

function makeMockFirestore(initial: {
  studentXpActivities?: Record<string, { type: string; xp: number; sourceId: string; title: string }>;
  studentUnlocked?: string[];
  results?: Array<{ id: string; studentId: string; type: 'exercice' | 'evaluation'; score: number }>;
  schoolThresholds?: Record<string, number>;
}) {
  const state = {
    studentUnlocked: [...(initial.studentUnlocked ?? [])],
    schoolThresholds: initial.schoolThresholds ? { ...initial.schoolThresholds } : undefined,
    commits: [] as Array<{ fieldPaths: string[]; body: Record<string, unknown> }>,
  };

  const fetchFn: typeof fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input.toString();

    if (url.endsWith('/students/stu_1') && (!init?.method || init.method === 'GET')) {
      const xpFields: Record<string, unknown> = {};
      for (const [k, e] of Object.entries(initial.studentXpActivities ?? {})) {
        xpFields[k] = {
          mapValue: {
            fields: {
              key: { stringValue: k },
              type: { stringValue: e.type },
              title: { stringValue: e.title },
              xp: { doubleValue: e.xp },
              sourceId: { stringValue: e.sourceId },
              awardedAt: { stringValue: '2026-01-01T00:00:00.000Z' },
              awardedBy: { stringValue: 'prof' },
            },
          },
        };
      }
      return new Response(
        JSON.stringify({
          name: 'projects/info-f6979/databases/(default)/documents/students/stu_1',
          updateTime: '2026-01-01T00:00:00.000Z',
          fields: {
            firebaseUid: { stringValue: STUDENT_UID },
            codeEcole: { stringValue: 'INFO2026' },
            points: { doubleValue: 99999 }, // Intentionally stale/spoofed field; server must ignore!
            xpActivities: { mapValue: { fields: xpFields } },
            unlockedGameCategories: {
              arrayValue: {
                values: state.studentUnlocked.map((id) => ({ stringValue: id })),
              },
            },
          },
        }),
        { status: 200 }
      );
    }

    if (url.includes('/schools/ecole_principale')) {
      const fields: Record<string, unknown> = {};
      if (state.schoolThresholds) {
        const tf: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(state.schoolThresholds)) {
          tf[k] = { integerValue: String(v) };
        }
        fields.gameUnlockThresholds = { mapValue: { fields: tf } };
      }
      return new Response(JSON.stringify({ fields }), { status: 200 });
    }

    if (url.endsWith(':runQuery')) {
      const parsed = JSON.parse(String(init?.body ?? '{}'));
      const fromCol = parsed?.structuredQuery?.from?.[0]?.collectionId;
      if (fromCol === 'results') {
        const rows = (initial.results ?? []).map((r) => ({
          document: {
            name: `projects/info-f6979/databases/(default)/documents/results/${r.id}`,
            fields: {
              studentId: { stringValue: r.studentId },
              type: { stringValue: r.type },
              score: { doubleValue: r.score },
            },
          },
        }));
        return new Response(JSON.stringify(rows), { status: 200 });
      }
      return new Response(JSON.stringify([]), { status: 200 });
    }

    if (url.endsWith(':commit')) {
      const parsed = JSON.parse(String(init?.body ?? '{}'));
      const write = parsed.writes[0];
      const fieldPaths: string[] = write.updateMask.fieldPaths;
      state.commits.push({ fieldPaths, body: write });
      if (fieldPaths.includes('unlockedGameCategories')) {
        state.studentUnlocked = (write.update.fields.unlockedGameCategories.arrayValue.values ?? []).map(
          (v: { stringValue: string }) => v.stringValue
        );
      }
      if (fieldPaths.includes('gameUnlockThresholds')) {
        const next: Record<string, number> = {};
        for (const [k, v] of Object.entries(write.update.fields.gameUnlockThresholds.mapValue.fields)) {
          next[k] = Number((v as { integerValue: string }).integerValue);
        }
        state.schoolThresholds = next;
      }
      return new Response(JSON.stringify({ writeResults: [{}] }), { status: 200 });
    }

    return new Response('{}', { status: 404 });
  };

  return { state, fetchFn };
}

const baseEnv = {
  FIREBASE_PROJECT_ID: 'info-f6979',
  PROF_ALLOWED_EMAILS: PROF_EMAIL,
};

test('rejects unauthenticated request even with spoofed points: 9999', async () => {
  const res = await handleGamesUnlockRequest(
    { action: 'sync', studentId: 'stu_1', points: 9999, unlockedGameCategories: ['cybersecurite'] },
    baseEnv,
    {},
    {
      fetchFn: async () => {
        throw new Error('Should not hit Firestore');
      },
    }
  );
  assert.equal(res.status, 401);
});

test('returns 503 serverUnconfigured when service account is missing', async () => {
  const res = await handleGamesUnlockRequest(
    { action: 'sync', studentId: 'stu_1' },
    baseEnv,
    { authorization: 'Bearer valid-token' },
    {
      verifyIdTokenFn: async () => ({ uid: STUDENT_UID }),
      getServiceAccountTokenFn: async () => null,
    }
  );
  assert.equal(res.status, 503);
  assert.equal(res.body.serverUnconfigured, true);
});

test('ignores spoofed client XP/unlocks and enforces sequential 200 XP rule server-side', async () => {
  const mock = makeMockFirestore({
    results: [
      { id: 'r1', studentId: 'stu_1', type: 'exercice', score: 20 },
      { id: 'r2', studentId: 'stu_1', type: 'evaluation', score: 18 },
    ],
    studentXpActivities: {
      'atelier:a1': { type: 'atelier', xp: 162, sourceId: 'a1', title: 'Atelier' },
    },
  });

  // Total official XP = 20 + 18 + 162 = 200 XP (NOT the spoofed 99999!)
  const res = await handleGamesUnlockRequest(
    {
      action: 'sync',
      studentId: 'stu_1',
      points: 99999,
      officialXp: 99999,
      unlockedGameCategories: ['culture', 'html_css', 'scratch', 'python', 'excel', 'robotique', 'cybersecurite', 'logique'],
    },
    baseEnv,
    { authorization: 'Bearer valid-token' },
    {
      fetchFn: mock.fetchFn,
      verifyIdTokenFn: async () => ({ uid: STUDENT_UID }),
      getServiceAccountTokenFn: async () => 'sa-token',
    }
  );

  assert.equal(res.status, 200);
  assert.equal(res.body.officialXp, 200);
  assert.deepEqual(res.body.unlockedIds, ['culture', 'html_css', 'scratch']);
  assert.deepEqual(res.body.newlyUnlockedIds, ['culture', 'html_css', 'scratch']);
  assert.equal(res.body.nextLockedCategoryId, 'python');
  assert.equal(mock.state.commits.length, 1);
  // STRICT: Server commit ONLY updates unlockedGameCategories, NEVER points or xpActivities!
  assert.deepEqual(mock.state.commits[0].fieldPaths, ['unlockedGameCategories']);
  assert.deepEqual(mock.state.studentUnlocked, ['culture', 'html_css', 'scratch']);
});

test('blocks another student from syncing someone else account', async () => {
  const mock = makeMockFirestore({});
  const res = await handleGamesUnlockRequest(
    { action: 'sync', studentId: 'stu_1' },
    baseEnv,
    { authorization: 'Bearer other-token' },
    {
      fetchFn: mock.fetchFn,
      verifyIdTokenFn: async () => ({ uid: OTHER_STUDENT_UID }),
      getServiceAccountTokenFn: async () => 'sa-token',
    }
  );
  assert.equal(res.status, 403);
  assert.equal(mock.state.commits.length, 0);
});

test('blocks students from updating game unlock thresholds', async () => {
  const mock = makeMockFirestore({});
  const res = await handleGamesUnlockRequest(
    { action: 'update_thresholds', thresholds: { culture: 0 } },
    baseEnv,
    { authorization: 'Bearer student-token' },
    {
      fetchFn: mock.fetchFn,
      verifyIdTokenFn: async () => ({ uid: STUDENT_UID, email: 'eleve@example.com' }),
      getServiceAccountTokenFn: async () => 'sa-token',
    }
  );
  assert.equal(res.status, 403);
  assert.equal(mock.state.commits.length, 0);
});

test('allows authorized teacher to update thresholds and rejects invalid values', async () => {
  const mock = makeMockFirestore({});

  const bad = await handleGamesUnlockRequest(
    { action: 'update_thresholds', thresholds: { python: -10 } },
    baseEnv,
    { authorization: 'Bearer prof-token' },
    {
      fetchFn: mock.fetchFn,
      verifyIdTokenFn: async () => ({ uid: 'prof-uid', email: PROF_EMAIL }),
      getServiceAccountTokenFn: async () => 'sa-token',
    }
  );
  assert.equal(bad.status, 400);

  const ok = await handleGamesUnlockRequest(
    { action: 'update_thresholds', thresholds: { culture: 30, python: 200 } },
    baseEnv,
    { authorization: 'Bearer prof-token' },
    {
      fetchFn: mock.fetchFn,
      verifyIdTokenFn: async () => ({ uid: 'prof-uid', email: PROF_EMAIL }),
      getServiceAccountTokenFn: async () => 'sa-token',
    }
  );
  assert.equal(ok.status, 200);
  assert.equal(mock.state.schoolThresholds?.culture, 30);
  assert.equal(mock.state.schoolThresholds?.python, 200);
  assert.equal(mock.state.schoolThresholds?.excel, 280);
});

test('blocks students from resetting game progress', async () => {
  const mock = makeMockFirestore({});
  const res = await handleGamesUnlockRequest(
    { action: 'reset_game_progress', studentId: 'stu_1' },
    baseEnv,
    { authorization: 'Bearer student-token' },
    {
      fetchFn: mock.fetchFn,
      verifyIdTokenFn: async () => ({ uid: STUDENT_UID, email: 'eleve@example.com' }),
      getServiceAccountTokenFn: async () => 'sa-token',
    }
  );
  assert.equal(res.status, 403);
  assert.equal(mock.state.commits.length, 0);
});

test('allows authorized teacher to reset ONLY game_results docs for a student', async () => {
  const deletedDocs: string[] = [];
  const fetchFn: typeof fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input.toString();
    if (url.endsWith(':runQuery')) {
      const parsed = JSON.parse(String(init?.body ?? '{}'));
      assert.equal(parsed?.structuredQuery?.from?.[0]?.collectionId, 'game_results');
      return new Response(
        JSON.stringify([
          {
            document: {
              name: 'projects/info-f6979/databases/(default)/documents/game_results/gr_1',
            },
          },
          {
            document: {
              name: 'projects/info-f6979/databases/(default)/documents/game_results/gr_2',
            },
          },
          {
            // Defensive check: server ignores anything outside game_results
            document: {
              name: 'projects/info-f6979/databases/(default)/documents/students/stu_1',
            },
          },
        ]),
        { status: 200 }
      );
    }
    if (url.endsWith(':commit')) {
      const parsed = JSON.parse(String(init?.body ?? '{}'));
      for (const write of parsed.writes as Array<{ delete?: string }>) {
        if (write.delete) deletedDocs.push(write.delete);
      }
      return new Response(JSON.stringify({ writeResults: [{}, {}] }), { status: 200 });
    }
    return new Response('{}', { status: 404 });
  };

  const res = await handleGamesUnlockRequest(
    { action: 'reset_game_progress', studentId: 'stu_1' },
    baseEnv,
    { authorization: 'Bearer prof-token' },
    {
      fetchFn,
      verifyIdTokenFn: async () => ({ uid: 'prof-uid', email: PROF_EMAIL }),
      getServiceAccountTokenFn: async () => 'sa-token',
    }
  );

  assert.equal(res.status, 200);
  assert.equal(res.body.deletedCount, 2);
  assert.deepEqual(deletedDocs, [
    'projects/info-f6979/databases/(default)/documents/game_results/gr_1',
    'projects/info-f6979/databases/(default)/documents/game_results/gr_2',
  ]);
});

test('delete_all_game_history rejects non-prof and deletes ONLY game_results docs for authorized prof', async () => {
  const deletedDocs: string[] = [];
  const fetchFn: typeof fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input.toString();
    if (url.endsWith(':runQuery')) {
      const parsed = JSON.parse(String(init?.body ?? '{}'));
      assert.equal(parsed?.structuredQuery?.from?.[0]?.collectionId, 'game_results');
      assert.equal(parsed?.structuredQuery?.where, undefined);
      return new Response(
        JSON.stringify([
          { document: { name: 'projects/info-f6979/databases/(default)/documents/game_results/gr_1' } },
          { document: { name: 'projects/info-f6979/databases/(default)/documents/game_results/gr_2' } },
          { document: { name: 'projects/info-f6979/databases/(default)/documents/students/stu_1' } },
          { document: { name: 'projects/info-f6979/databases/(default)/documents/results/res_1' } },
          { document: { name: 'projects/info-f6979/databases/(default)/documents/notes_informatique/n_1' } },
        ]),
        { status: 200 }
      );
    }
    if (url.endsWith(':commit')) {
      const parsed = JSON.parse(String(init?.body ?? '{}'));
      for (const write of parsed.writes as Array<{ delete?: string }>) {
        if (write.delete) deletedDocs.push(write.delete);
      }
      return new Response(JSON.stringify({ writeResults: [{}, {}] }), { status: 200 });
    }
    return new Response('{}', { status: 404 });
  };

  const denied = await handleGamesUnlockRequest(
    { action: 'delete_all_game_history' },
    baseEnv,
    { authorization: 'Bearer stu-token' },
    {
      fetchFn,
      verifyIdTokenFn: async () => ({ uid: 'stu-uid', email: 'student@example.com' }),
      getServiceAccountTokenFn: async () => 'sa-token',
    }
  );
  assert.equal(denied.status, 403);
  assert.equal(deletedDocs.length, 0);

  const ok = await handleGamesUnlockRequest(
    { action: 'delete_all_game_history' },
    baseEnv,
    { authorization: 'Bearer prof-token' },
    {
      fetchFn,
      verifyIdTokenFn: async () => ({ uid: 'prof-uid', email: PROF_EMAIL }),
      getServiceAccountTokenFn: async () => 'sa-token',
    }
  );
  assert.equal(ok.status, 200);
  assert.equal(ok.body.deletedCount, 2);
  assert.deepEqual(deletedDocs, [
    'projects/info-f6979/databases/(default)/documents/game_results/gr_1',
    'projects/info-f6979/databases/(default)/documents/game_results/gr_2',
  ]);
});

