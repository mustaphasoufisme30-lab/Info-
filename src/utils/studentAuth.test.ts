import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  LOGIN_LOCKOUT_DURATION_MS,
  STUDENT_AUTH_MESSAGES,
  createLoginRateLimiter,
  generateUniqueSecretCode,
  normalizeSecretCode,
} from './studentAuthLogic';
import {
  handleStudentLoginByCode,
  handleSyncStudentAuthCode,
  hashSecretCode,
  verifyStudentSessionToken,
  type StudentAuthFailedLogEntry,
} from './studentAuthServer';

describe('Student secret-code auth logic & server API', () => {
  it('generates unique codes and regenerates automatically on duplicate collision', () => {
    const firstHash = hashSecretCode('AYA-1APIC-1234');
    const generated = generateUniqueSecretCode({
      prenom: 'Aya',
      classe: '1APIC',
      existingCodes: ['AYA-1APIC-1234'],
      existingHashes: [firstHash],
      hashFn: hashSecretCode,
      forcedFourDigitNumber: 1234,
    });
    assert.notEqual(normalizeSecretCode(generated), 'AYA-1APIC-1234');
    assert.match(generated, /^AYA-1APIC-\d{4,6}$/);
  });

  it('blocks login for 5 minutes after 3 consecutive failed attempts and resets after expiry', () => {
    const limiter = createLoginRateLimiter(3, LOGIN_LOCKOUT_DURATION_MS);
    const t0 = 1_000_000;

    assert.equal(limiter.recordFailure('ip:1.1.1.1', t0).locked, false);
    assert.equal(limiter.recordFailure('ip:1.1.1.1', t0 + 1000).locked, false);
    const third = limiter.recordFailure('ip:1.1.1.1', t0 + 2000);
    assert.equal(third.locked, true);
    assert.equal(limiter.isLocked('ip:1.1.1.1', t0 + 60_000).locked, true);
    // Automatically unlocks after 5 minutes
    assert.equal(
      limiter.isLocked('ip:1.1.1.1', t0 + 2000 + LOGIN_LOCKOUT_DURATION_MS + 1).locked,
      false
    );
  });

  it('authenticates via student_auth hash, sets signed SESSION_SECRET cookie, and never returns code list', async () => {
    const secret = 'HIBA-2APIC-5678';
    const expectedHash = hashSecretCode(secret);
    const logs: StudentAuthFailedLogEntry[] = [];

    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      if (url.includes(':runQuery')) {
        const body = JSON.parse(String(init?.body ?? '{}'));
        const filterVal = body?.structuredQuery?.where?.fieldFilter?.value?.stringValue;
        if (filterVal === expectedHash) {
          return new Response(
            JSON.stringify([
              {
                document: {
                  name: 'projects/info-f6979/databases/(default)/documents/student_auth/stu-42',
                  fields: {
                    eleveId: { stringValue: 'stu-42' },
                    codeSecretHash: { stringValue: expectedHash },
                  },
                },
              },
            ]),
            { status: 200 }
          );
        }
        return new Response(JSON.stringify([]), { status: 200 });
      }
      if (url.includes('/students/stu-42')) {
        return new Response(
          JSON.stringify({
            name: 'projects/info-f6979/databases/(default)/documents/students/stu-42',
            fields: {
              nom: { stringValue: 'MAHFOUD' },
              prenom: { stringValue: 'HIBA' },
              classe: { stringValue: '2APIC' },
              groupe: { stringValue: 'Groupe A' },
              avatar: { stringValue: 'fille' },
            },
          }),
          { status: 200 }
        );
      }
      return new Response('', { status: 404 });
    };

    const env = { SESSION_SECRET: 'test-session-secret-xyz' };
    const res = await handleStudentLoginByCode(
      { codeSecret: ' hiba-2apic-5678 ' },
      env,
      { 'x-requested-with': 'fetch', host: 'localhost:3000' },
      '10.0.0.5',
      {
        fetchFn: mockFetch,
        rateLimiter: createLoginRateLimiter(),
        logFailureFn: (e) => logs.push(e),
        getServiceAccountTokenFn: async () => 'fake-sa-token',
      }
    );

    assert.equal(res.status, 200);
    assert.equal(res.body.ok, true);
    const student = res.body.student as Record<string, unknown>;
    assert.equal(student.id, 'stu-42');
    assert.equal(student.nom, 'MAHFOUD');
    assert.equal(student.prenom, 'HIBA');
    assert.equal(student.classe, '2APIC');
    assert.equal('codeEleve' in student, false);
    assert.equal('codes' in res.body, false);
    assert.equal(logs.length, 0);

    const sessionCookie = res.setCookies?.find((c) => c.startsWith('robotix_student_session='));
    assert.ok(sessionCookie);
    assert.ok(sessionCookie!.includes('HttpOnly'));
    const rawToken = decodeURIComponent(sessionCookie!.split(';')[0].split('=')[1]);
    const verified = verifyStudentSessionToken(rawToken, env);
    assert.equal(verified?.eleveId, 'stu-42');
  });

  it('logs failed attempts without plaintext secret and locks out on 3rd wrong code', async () => {
    const logs: StudentAuthFailedLogEntry[] = [];
    const limiter = createLoginRateLimiter();
    const emptyFetch: typeof fetch = async () => new Response(JSON.stringify([]), { status: 200 });
    const deps = {
      fetchFn: emptyFetch,
      rateLimiter: limiter,
      logFailureFn: (e: StudentAuthFailedLogEntry) => logs.push(e),
      getServiceAccountTokenFn: async () => 'fake-sa',
    };
    const env = { SESSION_SECRET: 'test-sec' };
    const headers = { 'x-requested-with': 'fetch' };

    const r1 = await handleStudentLoginByCode({ codeSecret: 'WRONG-1111' }, env, headers, '2.2.2.2', deps);
    assert.equal(r1.status, 401);
    assert.equal(r1.body.error, STUDENT_AUTH_MESSAGES.incorrect);

    const r2 = await handleStudentLoginByCode({ codeSecret: 'WRONG-2222' }, env, headers, '2.2.2.2', deps);
    assert.equal(r2.status, 401);
    assert.equal(r2.body.error, STUDENT_AUTH_MESSAGES.incorrect);

    const r3 = await handleStudentLoginByCode({ codeSecret: 'WRONG-3333' }, env, headers, '2.2.2.2', deps);
    assert.equal(r3.status, 429);
    assert.equal(r3.body.error, STUDENT_AUTH_MESSAGES.locked);

    assert.equal(logs.length, 3);
    assert.equal(JSON.stringify(logs).includes('WRONG-'), false);
    assert.equal(logs[2].locked, true);
  });

  it('rejects non-string injection payloads and unauthorized sync calls', async () => {
    const res = await handleStudentLoginByCode(
      { codeSecret: { $gt: '' } },
      { SESSION_SECRET: 'sec' },
      { 'x-requested-with': 'fetch' },
      '3.3.3.3',
      { rateLimiter: createLoginRateLimiter(), logFailureFn: () => {} }
    );
    assert.equal(res.status, 400);

    const syncRes = await handleSyncStudentAuthCode(
      { eleveId: 's1', codeSecret: 'ABC-1APIC-1234' },
      {},
      {}
    );
    assert.equal(syncRes.status, 401);
  });

  it('authenticates existing database codeEleve records seamlessly even with spaces or lowercase', async () => {
    const legacyFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      if (url.includes(':runQuery')) {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      if (url.includes('/students?pageSize=300') && (!init?.method || init.method === 'GET')) {
        return new Response(
          JSON.stringify({
            documents: [
              {
                name: 'projects/info-f6979/databases/(default)/documents/students/legacy-7',
                fields: {
                  nom: { stringValue: 'BERRADA' },
                  prenom: { stringValue: 'SALMA' },
                  classe: { stringValue: '3APIC' },
                  groupe: { stringValue: 'Groupe B' },
                  avatar: { stringValue: 'fille' },
                  codeEleve: { stringValue: 'salma 3apic 7788' },
                },
              },
            ],
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({ documents: [] }), { status: 200 });
    };

    const res = await handleStudentLoginByCode(
      { codeSecret: 'SALMA3APIC7788' },
      { SESSION_SECRET: 'test-sec-existing' },
      { 'x-requested-with': 'fetch' },
      '5.5.5.5',
      {
        fetchFn: legacyFetch,
        rateLimiter: createLoginRateLimiter(),
        logFailureFn: () => {},
        getServiceAccountTokenFn: async () => null,
      }
    );
    assert.equal(res.status, 200);
    assert.equal(res.body.ok, true);
    assert.equal((res.body.student as Record<string, unknown>).id, 'legacy-7');
  });

  it('batch-syncs existing codes with studentId/eleveId aliases and reports duplicates without aborting', async () => {
    const upserted: string[] = [];
    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      if (url.includes(':runQuery')) {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      if (init?.method === 'PATCH' && url.includes('/student_auth/')) {
        upserted.push(url.split('/student_auth/')[1].split('?')[0]);
        return new Response('{}', { status: 200 });
      }
      return new Response('', { status: 404 });
    };

    const res = await handleSyncStudentAuthCode(
      {
        items: [
          { eleveId: 'e1', codeSecret: 'AYA-1APIC-1001' },
          { studentId: 'e2', codeSecret: 'OMAR-2APIC-2002' },
          { studentId: 'e3', codeSecret: 'aya-1apic-1001' }, // duplicate of e1
        ],
      },
      { PROF_ALLOWED_EMAILS: 'prof@ecole.ma' },
      { authorization: 'Bearer valid-prof-token' },
      {
        fetchFn: mockFetch,
        verifyIdTokenFn: async () => ({ uid: 'prof-1', email: 'prof@ecole.ma' }),
        getServiceAccountTokenFn: async () => 'fake-sa-token',
      }
    );

    assert.equal(res.status, 200);
    assert.equal(res.body.syncedCount, 2);
    assert.equal(res.body.skippedDuplicates, 1);
    assert.deepEqual(upserted, ['e1', 'e2']);
  });
});
