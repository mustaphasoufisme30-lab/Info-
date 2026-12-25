import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PROF_WRONG_CREDENTIALS_MESSAGE,
  extractClaimedProf,
  formatProfPasswordAuthError,
  hasClaimedProfAccount,
  isAuthorizedProfUser,
  resolvePrimarySchool,
  validateProfLoginInput,
  validateProfSetupInput,
} from './profAuthLogic';
import { assertAuthenticatedProfUser } from './robotixLogic';

test('unauthenticated, anonymous, or unclaimed users are strictly blocked from Espace Prof', () => {
  const claimed = { profUid: 'uid-prof-1', profEmail: 'prof@ecole.ma' };
  assert.equal(isAuthorizedProfUser(null, claimed), false);
  assert.equal(isAuthorizedProfUser(undefined, claimed), false);
  assert.equal(isAuthorizedProfUser({ uid: 'uid-prof-1', isAnonymous: true }, claimed), false);
  // Fail-closed: before a prof account is claimed, even an existing Auth user cannot enter
  assert.equal(isAuthorizedProfUser({ uid: 'random-uid', email: 'other@example.com' }, {}), false);
  assert.equal(hasClaimedProfAccount({}), false);
  assert.equal(hasClaimedProfAccount(claimed), true);
});

test('only the single claimed prof account UID or email can enter Espace Prof', () => {
  const claimedByUid = { profUid: 'uid-prof-1', profEmail: 'prof@ecole.ma' };
  assert.equal(
    isAuthorizedProfUser({ uid: 'uid-prof-1', email: 'prof@ecole.ma' }, claimedByUid),
    true
  );
  // Different UID even with same email string -> blocked
  assert.equal(
    isAuthorizedProfUser({ uid: 'uid-attacker', email: 'prof@ecole.ma' }, claimedByUid),
    false
  );
  // Different UID & email -> blocked
  assert.equal(
    isAuthorizedProfUser({ uid: 'uid-other', email: 'eleve@ecole.ma' }, claimedByUid),
    false
  );

  const claimedByEmailOnly = { profEmail: '  PROF@Ecole.MA  ' };
  assert.equal(
    isAuthorizedProfUser({ uid: 'uid-x', email: 'prof@ecole.ma' }, claimedByEmailOnly),
    true
  );
  assert.equal(
    isAuthorizedProfUser({ uid: 'uid-x', email: 'other@ecole.ma' }, claimedByEmailOnly),
    false
  );
});

test('resolvePrimarySchool prioritizes ecole_principale and extracts claimed prof info', () => {
  const schools = [
    { id: 'other', nomEcole: 'Other', codeEcole: 'O1', profUid: 'wrong' },
    {
      id: 'ecole_principale',
      nomEcole: 'Main',
      codeEcole: 'M1',
      profUid: 'real-prof-uid',
      profEmail: 'Prof@Main.MA',
    },
  ];
  const primary = resolvePrimarySchool(schools);
  assert.equal(primary?.id, 'ecole_principale');
  assert.deepEqual(extractClaimedProf(primary), {
    profUid: 'real-prof-uid',
    profEmail: 'prof@main.ma',
  });
});

test('wrong credentials return exact required French error message', () => {
  assert.equal(
    formatProfPasswordAuthError({ code: 'auth/wrong-password' }),
    PROF_WRONG_CREDENTIALS_MESSAGE
  );
  assert.equal(
    formatProfPasswordAuthError({ code: 'auth/invalid-credential' }),
    PROF_WRONG_CREDENTIALS_MESSAGE
  );
  assert.equal(
    formatProfPasswordAuthError({ code: 'auth/user-not-found' }),
    PROF_WRONG_CREDENTIALS_MESSAGE
  );
  assert.equal(
    formatProfPasswordAuthError({ code: 'auth/invalid-email' }),
    PROF_WRONG_CREDENTIALS_MESSAGE
  );
  assert.equal(
    formatProfPasswordAuthError(new Error('some internal message')),
    PROF_WRONG_CREDENTIALS_MESSAGE
  );
});

test('login and first-time setup validators enforce valid email and password confirmation', () => {
  assert.equal(validateProfLoginInput({ email: '', password: 'secret' }).ok, false);
  assert.equal(validateProfLoginInput({ email: 'prof@ecole.ma', password: '' }).ok, false);
  assert.deepEqual(validateProfLoginInput({ email: ' Prof@Ecole.MA ', password: 'secret' }), {
    ok: true,
    email: 'prof@ecole.ma',
    password: 'secret',
  });

  assert.equal(
    validateProfSetupInput({ email: 'bad-email', password: 'password123', confirmPassword: 'password123' }).ok,
    false
  );
  assert.equal(
    validateProfSetupInput({ email: 'prof@ecole.ma', password: '123', confirmPassword: '123' }).ok,
    false
  );
  assert.equal(
    validateProfSetupInput({ email: 'prof@ecole.ma', password: 'password123', confirmPassword: 'other' }).ok,
    false
  );
  assert.equal(
    validateProfSetupInput({ email: 'prof@ecole.ma', password: 'password123', confirmPassword: 'password123' }).ok,
    true
  );
});

test('assertAuthenticatedProfUser blocks unauthenticated, anonymous, and wrong-account writes', () => {
  const claimed = { profUid: 'uid-prof-1', profEmail: 'prof@ecole.ma' };
  assert.throws(() => assertAuthenticatedProfUser(null, 'modifier les points', claimed));
  assert.throws(() =>
    assertAuthenticatedProfUser({ uid: 'uid-prof-1', isAnonymous: true }, 'modifier les points', claimed)
  );
  assert.throws(() =>
    assertAuthenticatedProfUser({ uid: 'uid-other', email: 'other@ecole.ma' }, 'modifier les points', claimed)
  );
  assert.doesNotThrow(() =>
    assertAuthenticatedProfUser({ uid: 'uid-prof-1', email: 'prof@ecole.ma' }, 'modifier les points', claimed)
  );
});
