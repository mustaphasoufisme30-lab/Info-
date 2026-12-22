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
});
