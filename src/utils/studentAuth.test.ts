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
  verifyStudentSessionToken,
  type StudentAuthLogEntry,
} from './studentAuthServer';

describe('Student login via students / CodeEleve', () => {
  it('generates unique codes and regenerates automatically on duplicate collision', () => {
    const generated = generateUniqueSecretCode({
      prenom: 'Amir',
      classe: '1APIC',
      existingCodes: ['AMIR-1APIC-2764'],
      forcedFourDigitNumber: 2764,
    });
    assert.notEqual(normalizeSecretCode(generated), 'AMIR-1APIC-2764');
    assert.match(generated, /^AMIR-1APIC-\d{4,6}$/);
  });

  it('blocks login for 5 minutes after 3 consecutive failed attempts and resets after expiry', () => {
    const limiter = createLoginRateLimiter(3, LOGIN_LOCKOUT_DURATION_MS);
    const t0 = 1_000_000;

    assert.equal(limiter.recordFailure('ip:1.1.1.1', t0).locked, false);
    assert.equal(limiter.recordFailure('ip:1.1.1.1', t0 + 1000).locked, false);
    assert.equal(limiter.recordFailure('ip:1.1.1.1', t0 + 2000).locked, true);
    assert.equal(limiter.isLocked('ip:1.1.1.1', t0 + 60_000).locked, true);
    assert.equal(
      limiter.isLocked('ip:1.1.1.1', t0 + 2000 + LOGIN_LOCKOUT_DURATION_MS + 1).locked,
      false
    );
  });

  it('queries collection students / CodeEleve directly without hashing and sets signed HttpOnly cookie', async () => {
    const logs: Array<{ message: string; entry: StudentAuthLogEntry }> = [];
    const seenCollections: string[] = [];
    const seenFields: string[] = [];

    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      if (url.includes(':runQuery')) {
        const body = JSON.parse(String(init?.body ?? '{}'));
        const col = body?.structuredQuery?.from?.[0]?.collectionId;
        const fieldPath = body?.structuredQuery?.where?.fieldFilter?.field?.fieldPath;
        const filterVal = body?.structuredQuery?.where?.fieldFilter?.value?.stringValue;
        seenCollections.push(col);
        seenFields.push(fieldPath);

        if (col === 'students' && fieldPath === 'CodeEleve' && filterVal === 'AMIR-1APIC-2764') {
          return new Response(
            JSON.stringify([
              {
                document: {
                  name: 'projects/info-f6979/databases/(default)/documents/students/amir-1',
                  fields: {
                    nom: { stringValue: 'EL AMIRI' },
                    prenom: { stringValue: 'AMIR' },
                    classe: { stringValue: '1APIC' },
                    groupe: { stringValue: 'Groupe A' },
                    avatar: { stringValue: 'garcon' },
                    CodeEleve: { stringValue: 'AMIR-1APIC-2764' },
                  },
                },
              },
            ]),
            { status: 200 }
          );
        }
        return new Response(JSON.stringify([]), { status: 200 });
      }
      return new Response('', { status: 404 });
    };

    const env = { SESSION_SECRET: 'test-session-secret-xyz' };
    const res = await handleStudentLoginByCode(
      { codeSecret: ' amir-1apic-2764 ' },
      env,
      { 'x-requested-with': 'fetch', host: 'localhost:3000' },
      '10.0.0.5',
      {
        fetchFn: mockFetch,
        rateLimiter: createLoginRateLimiter(),
        logFn: (message, entry) => logs.push({ message, entry }),
        getServiceAccountTokenFn: async () => null,
      }
    );

    assert.equal(res.status, 200);
    assert.equal(res.body.ok, true);
    assert.deepEqual(seenCollections, ['students']);
    assert.deepEqual(seenFields, ['CodeEleve']);
    const student = res.body.student as Record<string, unknown>;
    assert.equal(student.id, 'amir-1');
    assert.equal(student.prenom, 'AMIR');
    assert.equal(student.classe, '1APIC');
    assert.equal('codes' in res.body, false);
    assert.match(logs[0].message, /Recherche dans students \/ CodeEleve : trouvé/);
    assert.equal(logs[0].message.includes('2764'), false);

    const sessionCookie = res.setCookies?.find((c) => c.startsWith('robotix_student_session='));
    assert.ok(sessionCookie);
    assert.ok(sessionCookie!.includes('HttpOnly'));
    const rawToken = decodeURIComponent(sessionCookie!.split(';')[0].split('=')[1]);
    assert.equal(verifyStudentSessionToken(rawToken, env)?.eleveId, 'amir-1');
  });

  it('matches existing live students.codeEleve field and compact code without dashes or spaces', async () => {
    const mockFetch: typeof fetch = async (input, init) => {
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
                  codeEleve: { stringValue: 'SALMA-3APIC-7788' },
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
      { codeSecret: 'salma 3apic 7788' },
      { SESSION_SECRET: 'test-sec-existing' },
      { 'x-requested-with': 'fetch' },
      '5.5.5.5',
      {
        fetchFn: mockFetch,
        rateLimiter: createLoginRateLimiter(),
        logFn: () => {},
        getServiceAccountTokenFn: async () => null,
      }
    );
    assert.equal(res.status, 200);
    assert.equal(res.body.ok, true);
    assert.equal((res.body.student as Record<string, unknown>).id, 'legacy-7');
  });

  it('logs masked non trouvé attempts and locks out on 3rd wrong code', async () => {
    const logs: Array<{ message: string; entry: StudentAuthLogEntry }> = [];
    const emptyFetch: typeof fetch = async () => new Response(JSON.stringify([]), { status: 200 });
    const deps = {
      fetchFn: emptyFetch,
      rateLimiter: createLoginRateLimiter(),
      logFn: (message: string, entry: StudentAuthLogEntry) => logs.push({ message, entry }),
      getServiceAccountTokenFn: async () => null,
    };
    const env = { SESSION_SECRET: 'test-sec' };
    const headers = { 'x-requested-with': 'fetch' };

    const r1 = await handleStudentLoginByCode({ codeSecret: 'WRONG-1APIC-1111' }, env, headers, '2.2.2.2', deps);
    assert.equal(r1.status, 401);
    assert.equal(r1.body.error, STUDENT_AUTH_MESSAGES.incorrect);

    const r2 = await handleStudentLoginByCode({ codeSecret: 'WRONG-1APIC-2222' }, env, headers, '2.2.2.2', deps);
    assert.equal(r2.status, 401);

    const r3 = await handleStudentLoginByCode({ codeSecret: 'WRONG-1APIC-3333' }, env, headers, '2.2.2.2', deps);
    assert.equal(r3.status, 429);
    assert.equal(r3.body.error, STUDENT_AUTH_MESSAGES.locked);

    assert.equal(logs.length, 3);
    assert.match(logs[0].message, /Recherche dans students \/ CodeEleve : non trouvé/);
    assert.equal(logs.some((l) => l.message.includes('1111') || l.message.includes('2222') || l.message.includes('3333')), false);
    assert.equal(logs[2].entry.locked, true);
  });

  it('rejects non-string injection payloads', async () => {
    const res = await handleStudentLoginByCode(
      { codeSecret: { $gt: '' } },
      { SESSION_SECRET: 'sec' },
      { 'x-requested-with': 'fetch' },
      '3.3.3.3',
      { rateLimiter: createLoginRateLimiter(), logFn: () => {} }
    );
    assert.equal(res.status, 400);
  });
});
