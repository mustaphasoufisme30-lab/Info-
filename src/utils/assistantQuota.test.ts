import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeStudentQuotaState,
  formatQuotaCounterText,
  formatQuotaExhaustedText,
  getCasablancaDateKey,
  resolveEffectiveDailyLimit,
} from './assistantQuota';
import {
  clearAssistantServerMemoryForTests,
  handleAssistantChatRequest,
} from './assistantServer';

interface MockStudentDoc {
  updateTime: string;
  fields: Record<string, Record<string, unknown>>;
}

function createMockFirestoreFetch(initialStudents: Record<string, MockStudentDoc>, schoolLimit = 5) {
  const students = new Map<string, MockStudentDoc>();
  for (const [id, doc] of Object.entries(initialStudents)) {
    students.set(id, structuredClone(doc));
  }
  let versionCounter = 1;
  let forceForbiddenCommit = false;
  let simulateFirstCommitConflictOnce = false;

  const mockFetch: typeof fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input.toString();

    if (url.includes('/schools/ecole_principale') || url.includes('/schools?pageSize=1')) {
      const docPayload = {
        name: 'projects/info-f6979/databases/(default)/documents/schools/ecole_principale',
        fields: {
          nomEcole: { stringValue: 'Collège Al Amal' },
          codeEcole: { stringValue: 'INFO2026' },
          assistantDailyLimit: { integerValue: String(schoolLimit) },
        },
      };
      return new Response(
        JSON.stringify(url.includes('?pageSize=1') ? { documents: [docPayload] } : docPayload),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.includes('/students/')) {
      const id = decodeURIComponent(url.split('/students/')[1].split('?')[0]);
      const found = students.get(id);
      if (!found) {
        return new Response(JSON.stringify({ error: { code: 404 } }), { status: 404 });
      }
      return new Response(
        JSON.stringify({
          name: `projects/info-f6979/databases/(default)/documents/students/${id}`,
          updateTime: found.updateTime,
          fields: found.fields,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.endsWith(':commit') && init?.method === 'POST') {
      if (forceForbiddenCommit) {
        return new Response(
          JSON.stringify({ error: { code: 403, status: 'PERMISSION_DENIED' } }),
          { status: 403 }
        );
      }

      const payload = JSON.parse(String(init.body)) as {
        writes: Array<{
          currentDocument?: { updateTime?: string };
          update: {
            name: string;
            fields: Record<string, Record<string, unknown>>;
          };
        }>;
      };
      const write = payload.writes[0];
      const id = write.update.name.split('/').pop() ?? '';
      const existing = students.get(id);
      if (!existing) {
        return new Response(JSON.stringify({ error: { code: 404 } }), { status: 404 });
      }

      if (simulateFirstCommitConflictOnce) {
        simulateFirstCommitConflictOnce = false;
        // Another concurrent request incremented before this commit
        existing.fields.aiQuotaUsed = {
          integerValue: String(Number(existing.fields.aiQuotaUsed?.integerValue ?? '0') + 1),
        };
        versionCounter += 1;
        existing.updateTime = `2026-12-15T12:00:0${versionCounter}Z`;
        return new Response(JSON.stringify({ error: { code: 409, status: 'ABORTED' } }), {
          status: 409,
        });
      }

      if (
        write.currentDocument?.updateTime &&
        write.currentDocument.updateTime !== existing.updateTime
      ) {
        return new Response(JSON.stringify({ error: { code: 409, status: 'ABORTED' } }), {
          status: 409,
        });
      }

      for (const [k, v] of Object.entries(write.update.fields)) {
        existing.fields[k] = v;
      }
      versionCounter += 1;
      existing.updateTime = `2026-12-15T12:00:0${versionCounter}Z`;
      return new Response(JSON.stringify({ writeResults: [{ updateTime: existing.updateTime }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return new Response('{}', { status: 404 });
  };

  return {
    mockFetch,
    students,
    setForceForbiddenCommit: (val: boolean) => {
      forceForbiddenCommit = val;
    },
    triggerConflictOnce: () => {
      simulateFirstCommitConflictOnce = true;
    },
  };
}

function createMockAi(mode: 'ok' | 'fail' | 'empty' = 'ok') {
  let calls = 0;
  return {
    getCalls: () => calls,
    createAiClient: () => ({
      interactions: {
        create: async () => {
          calls += 1;
          if (mode === 'fail') {
            throw new Error('503 Upstream timeout');
          }
          if (mode === 'empty') {
            return { output_text: '   ' };
          }
          return { output_text: 'Réponse pédagogique Robotix !' };
        },
      },
      models: {
        generateContent: async () => {
          calls += 1;
          if (mode === 'fail') throw new Error('503 Upstream timeout');
          return { text: mode === 'empty' ? '' : 'Réponse fallback Robotix !' };
        },
      },
    }),
  };
}

function extractCookiesHeader(setCookies: string[] | undefined): string {
  if (!setCookies?.length) return '';
  return setCookies.map((c) => c.split(';')[0]).join('; ');
}

const TEST_ENV = {
  GEMINI_API_KEY: 'test-key-123',
  ASSISTANT_SESSION_SECRET: 'unit-test-secret',
  FIREBASE_PROJECT_ID: 'info-f6979',
};

test('Cas 1 & 2 : Un nouvel élève commence avec 5 questions, puis passe à 4 après 1 question', async () => {
  clearAssistantServerMemoryForTests();
  const mockDb = createMockFirestoreFetch({
    eleve_1: {
      updateTime: '2026-12-15T10:00:00Z',
      fields: {
        nom: { stringValue: 'ALAMI' },
        prenom: { stringValue: 'SARA' },
        codeEleve: { stringValue: 'SARA-1APIC-1111' },
      },
    },
  });
  const mockAi = createMockAi('ok');
  const now = new Date('2026-12-15T14:00:00Z'); // 15:00 Casablanca

  const statusRes = await handleAssistantChatRequest(
    {
      action: 'quota',
      studentId: 'eleve_1',
      studentCode: 'SARA-1APIC-1111',
    },
    TEST_ENV,
    {},
    { fetchFn: mockDb.mockFetch, nowFn: () => now }
  );
  assert.equal(statusRes.status, 200);
  const q1 = (statusRes.body as { quota: ReturnType<typeof computeStudentQuotaState> }).quota;
  assert.equal(q1.limit, 5);
  assert.equal(q1.remaining, 5);
  assert.equal(q1.used, 0);
  assert.equal(formatQuotaCounterText(q1.remaining, q1.limit, 'fr'), "Questions disponibles aujourd'hui : 5/5");

  const cookieHeader = extractCookiesHeader(statusRes.setCookies);
  const chatRes = await handleAssistantChatRequest(
    {
      message: 'Explique la boucle for en Python',
      lang: 'fr',
      studentId: 'eleve_1',
    },
    TEST_ENV,
    { cookie: cookieHeader },
    { fetchFn: mockDb.mockFetch, nowFn: () => now, createAiClient: mockAi.createAiClient }
  );

  assert.equal(chatRes.status, 200);
  assert.equal((chatRes.body as { reply: string }).reply, 'Réponse pédagogique Robotix !');
  const q2 = (chatRes.body as { quota: ReturnType<typeof computeStudentQuotaState> }).quota;
  assert.equal(q2.remaining, 4);
  assert.equal(q2.used, 1);
  assert.equal(mockDb.students.get('eleve_1')?.fields.aiQuotaUsed?.integerValue, '1');
});

test('Cas 3 : Après 5 questions, l’élève est bloqué (429) avant tout appel Gemini', async () => {
  clearAssistantServerMemoryForTests();
  const mockDb = createMockFirestoreFetch({
    eleve_5: {
      updateTime: '2026-12-15T10:00:00Z',
      fields: {
        nom: { stringValue: 'BENALI' },
        prenom: { stringValue: 'OMAR' },
        codeEleve: { stringValue: 'OMAR-2APIC-2222' },
        aiQuotaDate: { stringValue: '2026-12-15' },
        aiQuotaUsed: { integerValue: '4' },
      },
    },
  });
  const mockAi = createMockAi('ok');
  const now = new Date('2026-12-15T14:00:00Z');

  // 5ème question autorisée
  const fifthRes = await handleAssistantChatRequest(
    {
      message: 'Question 5',
      lang: 'fr',
      studentId: 'eleve_5',
      studentCode: 'OMAR-2APIC-2222',
    },
    TEST_ENV,
    {},
    { fetchFn: mockDb.mockFetch, nowFn: () => now, createAiClient: mockAi.createAiClient }
  );
  assert.equal(fifthRes.status, 200);
  const qAfter5 = (fifthRes.body as { quota: ReturnType<typeof computeStudentQuotaState> }).quota;
  assert.equal(qAfter5.remaining, 0);
  assert.equal(qAfter5.exhausted, true);
  assert.equal(mockAi.getCalls(), 1);

  // 6ème question bloquée côté serveur sans appeler l'IA
  const sixthRes = await handleAssistantChatRequest(
    {
      message: 'Question 6 interdite',
      lang: 'fr',
      studentId: 'eleve_5',
    },
    TEST_ENV,
    { cookie: extractCookiesHeader(fifthRes.setCookies) },
    { fetchFn: mockDb.mockFetch, nowFn: () => now, createAiClient: mockAi.createAiClient }
  );
  assert.equal(sixthRes.status, 429);
  assert.equal(mockAi.getCalls(), 1);
  assert.equal(
    (sixthRes.body as { error: string }).error,
    formatQuotaExhaustedText(5, 'fr')
  );
});

test('Cas 4 : Un élève ne peut pas utiliser le quota d’un autre élève (403 Forbidden)', async () => {
  clearAssistantServerMemoryForTests();
  const mockDb = createMockFirestoreFetch({
    eleve_a: {
      updateTime: '2026-12-15T10:00:00Z',
      fields: {
        nom: { stringValue: 'A' },
        prenom: { stringValue: 'ONE' },
        codeEleve: { stringValue: 'ONE-1APIC-0001' },
      },
    },
    eleve_b: {
      updateTime: '2026-12-15T10:00:00Z',
      fields: {
        nom: { stringValue: 'B' },
        prenom: { stringValue: 'TWO' },
        codeEleve: { stringValue: 'TWO-1APIC-0002' },
      },
    },
  });
  const mockAi = createMockAi('ok');
  const now = new Date('2026-12-15T14:00:00Z');

  // Élève A s'authentifie
  const bindA = await handleAssistantChatRequest(
    { action: 'quota', studentId: 'eleve_a', studentCode: 'ONE-1APIC-0001' },
    TEST_ENV,
    {},
    { fetchFn: mockDb.mockFetch, nowFn: () => now }
  );
  const cookieA = extractCookiesHeader(bindA.setCookies);

  // Élève A tente d'utiliser le quota de Élève B (même avec ou sans code)
  const spoofAttempt = await handleAssistantChatRequest(
    { message: 'Hack quota B', studentId: 'eleve_b', lang: 'fr' },
    TEST_ENV,
    { cookie: cookieA },
    { fetchFn: mockDb.mockFetch, nowFn: () => now, createAiClient: mockAi.createAiClient }
  );
  assert.equal(spoofAttempt.status, 403);
  assert.equal(mockAi.getCalls(), 0);
  assert.equal(mockDb.students.get('eleve_b')?.fields.aiQuotaUsed, undefined);

  // Requête directe sans session ni codeEleve exact également refusée
  const bruteForceAttempt = await handleAssistantChatRequest(
    { message: 'Hack quota B', studentId: 'eleve_b', studentCode: 'WRONG-CODE' },
    TEST_ENV,
    {},
    { fetchFn: mockDb.mockFetch, nowFn: () => now, createAiClient: mockAi.createAiClient }
  );
  assert.equal(bruteForceAttempt.status, 403);
  assert.equal(mockAi.getCalls(), 0);
});

test('Cas 5 : Réinitialisation automatique à minuit heure Africa/Casablanca', async () => {
  clearAssistantServerMemoryForTests();
  // En juillet, Casablanca est à UTC+1 : 2026-07-15T22:59:30Z = 23:59:30 à Casablanca (15 juil)
  // Et 2026-07-15T23:00:05Z = 00:00:05 à Casablanca (16 juil, alors qu'en UTC c'est encore le 15)
  const beforeMidnightCasa = new Date('2026-07-15T22:59:30Z');
  const afterMidnightCasa = new Date('2026-07-15T23:00:05Z');

  assert.equal(getCasablancaDateKey(beforeMidnightCasa), '2026-07-15');
  assert.equal(getCasablancaDateKey(afterMidnightCasa), '2026-07-16');

  const mockDb = createMockFirestoreFetch({
    eleve_midnight: {
      updateTime: '2026-07-15T22:50:00Z',
      fields: {
        nom: { stringValue: 'ZAKI' },
        prenom: { stringValue: 'LINA' },
        codeEleve: { stringValue: 'LINA-3APIC-3333' },
        aiQuotaDate: { stringValue: '2026-07-15' },
        aiQuotaUsed: { integerValue: '5' },
      },
    },
  });
  const mockAi = createMockAi('ok');

  // À 23:59:30 Casablanca, encore bloqué (0/5)
  const blockedRes = await handleAssistantChatRequest(
    {
      message: 'Avant minuit',
      studentId: 'eleve_midnight',
      studentCode: 'LINA-3APIC-3333',
    },
    TEST_ENV,
    {},
    { fetchFn: mockDb.mockFetch, nowFn: () => beforeMidnightCasa, createAiClient: mockAi.createAiClient }
  );
  assert.equal(blockedRes.status, 429);

  // À 00:00:05 Casablanca, réinitialisé automatiquement à 5/5 puis passe à 4/5 après 1 question !
  const resetRes = await handleAssistantChatRequest(
    {
      message: 'Après minuit Casablanca',
      studentId: 'eleve_midnight',
      studentCode: 'LINA-3APIC-3333',
    },
    TEST_ENV,
    {},
    { fetchFn: mockDb.mockFetch, nowFn: () => afterMidnightCasa, createAiClient: mockAi.createAiClient }
  );
  assert.equal(resetRes.status, 200);
  const quotaAfterReset = (resetRes.body as { quota: ReturnType<typeof computeStudentQuotaState> }).quota;
  assert.equal(quotaAfterReset.dateKey, '2026-07-16');
  assert.equal(quotaAfterReset.used, 1);
  assert.equal(quotaAfterReset.remaining, 4);
});

test('Cas 6 : Recharger la page ou changer de navigateur ne contourne pas la limite de 5/jour', async () => {
  clearAssistantServerMemoryForTests();
  const mockDb = createMockFirestoreFetch({
    eleve_cross_browser: {
      updateTime: '2026-12-15T10:00:00Z',
      fields: {
        nom: { stringValue: 'NADIR' },
        prenom: { stringValue: 'YOUSSEF' },
        codeEleve: { stringValue: 'YOUSSEF-2APIC-5555' },
        aiQuotaDate: { stringValue: '2026-12-15' },
        aiQuotaUsed: { integerValue: '5' },
      },
    },
  });
  const mockAi = createMockAi('ok');
  const now = new Date('2026-12-15T15:00:00Z');

  // Nouveau navigateur vierge (aucun cookie, aucun localStorage)
  const freshBrowserStatus = await handleAssistantChatRequest(
    {
      action: 'quota',
      studentId: 'eleve_cross_browser',
      studentCode: 'YOUSSEF-2APIC-5555',
    },
    TEST_ENV,
    {}, // Aucun cookie envoyé
    { fetchFn: mockDb.mockFetch, nowFn: () => now }
  );
  assert.equal(freshBrowserStatus.status, 200);
  const q = (freshBrowserStatus.body as { quota: ReturnType<typeof computeStudentQuotaState> }).quota;
  assert.equal(q.remaining, 0);
  assert.equal(q.exhausted, true);

  const attemptFromSecondBrowser = await handleAssistantChatRequest(
    {
      message: 'Contournement depuis Chrome ou Téléphone',
      studentId: 'eleve_cross_browser',
      studentCode: 'YOUSSEF-2APIC-5555',
    },
    TEST_ENV,
    {},
    { fetchFn: mockDb.mockFetch, nowFn: () => now, createAiClient: mockAi.createAiClient }
  );
  assert.equal(attemptFromSecondBrowser.status, 429);
  assert.equal(mockAi.getCalls(), 0);
});

test('Cas 7 : Une erreur technique de l’IA ou un message vide ne consomme aucun crédit', async () => {
  clearAssistantServerMemoryForTests();
  const mockDb = createMockFirestoreFetch({
    eleve_err: {
      updateTime: '2026-12-15T10:00:00Z',
      fields: {
        nom: { stringValue: 'TAZI' },
        prenom: { stringValue: 'SALMA' },
        codeEleve: { stringValue: 'SALMA-1APIC-7777' },
        aiQuotaDate: { stringValue: '2026-12-15' },
        aiQuotaUsed: { integerValue: '2' },
      },
    },
  });
  const now = new Date('2026-12-15T15:00:00Z');

  // 1. Message vide refusé avant traitement -> reste à 2 utilisés (3 restantes)
  const emptyRes = await handleAssistantChatRequest(
    {
      message: '   ',
      studentId: 'eleve_err',
      studentCode: 'SALMA-1APIC-7777',
    },
    TEST_ENV,
    {},
    { fetchFn: mockDb.mockFetch, nowFn: () => now, createAiClient: createMockAi('ok').createAiClient }
  );
  assert.equal(emptyRes.status, 400);
  assert.equal((emptyRes.body as { quota: { remaining: number } }).quota.remaining, 3);
  assert.equal(mockDb.students.get('eleve_err')?.fields.aiQuotaUsed?.integerValue, '2');

  // 2. Erreur technique Gemini -> crédit réservé puis remboursé atomiquement -> reste à 2 utilisés (3 restantes)
  const failRes = await handleAssistantChatRequest(
    {
      message: 'Question valide mais Gemini en panne',
      studentId: 'eleve_err',
      studentCode: 'SALMA-1APIC-7777',
    },
    TEST_ENV,
    {},
    { fetchFn: mockDb.mockFetch, nowFn: () => now, createAiClient: createMockAi('fail').createAiClient }
  );
  assert.equal(failRes.status, 502);
  assert.equal((failRes.body as { quota: { remaining: number } }).quota.remaining, 3);
  assert.equal(mockDb.students.get('eleve_err')?.fields.aiQuotaUsed?.integerValue, '2');
});

test('Atomicité CAS : si une requête concurrente modifie le document, la transaction relit la nouvelle valeur avant de continuer', async () => {
  clearAssistantServerMemoryForTests();
  const mockDb = createMockFirestoreFetch({
    eleve_cas: {
      updateTime: '2026-12-15T10:00:00Z',
      fields: {
        nom: { stringValue: 'IDRISSI' },
        prenom: { stringValue: 'ADAM' },
        codeEleve: { stringValue: 'ADAM-2APIC-9999' },
        aiQuotaDate: { stringValue: '2026-12-15' },
        aiQuotaUsed: { integerValue: '4' },
      },
    },
  });
  mockDb.triggerConflictOnce(); // La 1ère tentative échoue sur 409 car un autre appel vient d'utiliser le 5ème crédit
  const mockAi = createMockAi('ok');
  const now = new Date('2026-12-15T15:00:00Z');

  const res = await handleAssistantChatRequest(
    {
      message: 'Double clic simultané',
      studentId: 'eleve_cas',
      studentCode: 'ADAM-2APIC-9999',
    },
    TEST_ENV,
    {},
    { fetchFn: mockDb.mockFetch, nowFn: () => now, createAiClient: mockAi.createAiClient }
  );
  assert.equal(res.status, 429);
  assert.equal(mockAi.getCalls(), 0);
});

test('Limite configurable par l’admin et professeur vérifié illimité', async () => {
  clearAssistantServerMemoryForTests();
  assert.equal(resolveEffectiveDailyLimit(undefined, 10), 10);
  assert.equal(resolveEffectiveDailyLimit(12, 10), 12);
  assert.equal(resolveEffectiveDailyLimit(undefined, undefined), 5);

  const mockDb = createMockFirestoreFetch(
    {
      eleve_custom: {
        updateTime: '2026-12-15T10:00:00Z',
        fields: {
          nom: { stringValue: 'FILALI' },
          prenom: { stringValue: 'NOUR' },
          codeEleve: { stringValue: 'NOUR-3APIC-4444' },
          aiQuotaDate: { stringValue: '2026-12-15' },
          aiQuotaUsed: { integerValue: '5' },
        },
      },
    },
    10 // Professeur a augmenté la limite de l'école à 10 questions/jour
  );
  const now = new Date('2026-12-15T15:00:00Z');
  const studentRes = await handleAssistantChatRequest(
    { action: 'quota', studentId: 'eleve_custom', studentCode: 'NOUR-3APIC-4444' },
    TEST_ENV,
    {},
    { fetchFn: mockDb.mockFetch, nowFn: () => now }
  );
  assert.equal(studentRes.status, 200);
  assert.equal((studentRes.body as { quota: { limit: number; remaining: number } }).quota.limit, 10);
  assert.equal((studentRes.body as { quota: { limit: number; remaining: number } }).quota.remaining, 5);

  // Professeur authentifié avec token Firebase ID valide = accès illimité
  const profRes = await handleAssistantChatRequest(
    { message: 'Test professeur' },
    TEST_ENV,
    { authorization: 'Bearer valid-prof-jwt' },
    {
      fetchFn: mockDb.mockFetch,
      nowFn: () => now,
      createAiClient: createMockAi('ok').createAiClient,
      verifyFirebaseIdTokenFn: async (token) =>
        token === 'valid-prof-jwt' ? { uid: 'prof-uid-1', email: 'prof@ecole.ma' } : null,
    }
  );
  assert.equal(profRes.status, 200);
  assert.equal((profRes.body as { quota: { unlimited: boolean } }).quota.unlimited, true);
});
