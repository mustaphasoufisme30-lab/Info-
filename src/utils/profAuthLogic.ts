import type { School } from '../types';

export const PROF_WRONG_CREDENTIALS_MESSAGE = 'Email ou mot de passe incorrect';
export const PROF_ALREADY_CLAIMED_MESSAGE =
  'Un compte professeur est déjà enregistré. Connecte-toi avec ton email et ton mot de passe.';

export interface ClaimedProfInfo {
  profUid?: string | null;
  profEmail?: string | null;
}

export interface ProfAuthUserLike {
  uid?: string | null;
  email?: string | null;
  isAnonymous?: boolean | null;
}

export const LOCKED_PROF_UID = 'mmJ71QKuFxOkf6m4wFNdWKFktSg1';
export const LOCKED_PROF_EMAIL = 'mustaphasoufisme@gmail.com';

export const LOCKED_PROF_CLAIM: Readonly<ClaimedProfInfo> = Object.freeze({
  profUid: LOCKED_PROF_UID,
  profEmail: LOCKED_PROF_EMAIL,
});

export function normalizeProfEmail(email?: string | null): string {
  return String(email ?? '').trim().toLowerCase();
}

export function resolvePrimarySchool(schools: School[]): School | null {
  if (!Array.isArray(schools) || schools.length === 0) return null;
  return schools.find((s) => s.id === 'ecole_principale') ?? schools[0] ?? null;
}

export function extractClaimedProf(_school?: School | null): ClaimedProfInfo {
  return {
    profUid: LOCKED_PROF_UID,
    profEmail: LOCKED_PROF_EMAIL,
  };
}

export function hasClaimedProfAccount(claimed?: ClaimedProfInfo | null): boolean {
  if (!claimed) return false;
  return Boolean(claimed.profUid?.trim() || normalizeProfEmail(claimed.profEmail));
}

/**
 * Vérifie strictement qu'un utilisateur Firebase Auth est bien
 * le compte professeur unique autorisé.
 * - Refuse tout utilisateur absent ou anonyme.
 * - Par défaut, verrouille l'accès au seul UID professeur autorisé (LOCKED_PROF_UID).
 * - Si un UID prof est défini, exige une correspondance exacte sur l'UID.
 * - Sinon, si un email prof est défini, exige une correspondance exacte sur l'email.
 */
export function isAuthorizedProfUser(
  user: ProfAuthUserLike | null | undefined,
  claimed: ClaimedProfInfo | null | undefined = LOCKED_PROF_CLAIM
): boolean {
  if (!user || user.isAnonymous) return false;
  const uid = String(user.uid ?? '').trim();
  if (!uid) return false;

  const claimedUid = String(claimed?.profUid ?? '').trim();
  const claimedEmail = normalizeProfEmail(claimed?.profEmail);

  if (!claimedUid && !claimedEmail) {
    return false;
  }
  if (claimedUid) {
    return uid === claimedUid;
  }
  return normalizeProfEmail(user.email) === claimedEmail;
}

export function isValidProfEmailFormat(email: string): boolean {
  const cleaned = normalizeProfEmail(email);
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned);
}

export function validateProfLoginInput(input: {
  email: string;
  password: string;
}): { ok: true; email: string; password: string } | { ok: false; error: string } {
  const email = normalizeProfEmail(input.email);
  const password = String(input.password ?? '');
  if (!email || !password) {
    return { ok: false, error: PROF_WRONG_CREDENTIALS_MESSAGE };
  }
  if (!isValidProfEmailFormat(email)) {
    return { ok: false, error: PROF_WRONG_CREDENTIALS_MESSAGE };
  }
  return { ok: true, email, password };
}

export function validateProfSetupInput(input: {
  email: string;
  password: string;
  confirmPassword: string;
}): { ok: true; email: string; password: string } | { ok: false; error: string } {
  const email = normalizeProfEmail(input.email);
  const password = String(input.password ?? '');
  const confirmPassword = String(input.confirmPassword ?? '');

  if (!isValidProfEmailFormat(email)) {
    return { ok: false, error: 'Entre une adresse email valide.' };
  }
  if (password.length < 6) {
    return { ok: false, error: 'Le mot de passe doit contenir au moins 6 caractères.' };
  }
  if (password !== confirmPassword) {
    return { ok: false, error: 'Les deux mots de passe ne correspondent pas.' };
  }
  return { ok: true, email, password };
}

export function formatProfPasswordAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-email':
    case 'auth/missing-password':
      return PROF_WRONG_CREDENTIALS_MESSAGE;
    case 'auth/email-already-in-use':
      return 'Cet email existe déjà dans Firebase Auth. Connecte-toi avec l’onglet Connexion ou utilise un autre email.';
    case 'auth/weak-password':
      return 'Le mot de passe doit contenir au moins 6 caractères.';
    case 'auth/too-many-requests':
      return 'Trop de tentatives échouées. Patiente quelques minutes avant de réessayer.';
    case 'auth/operation-not-allowed':
      return 'Active d’abord « Email/Password » dans Firebase Console > Authentication > Sign-in method.';
    case 'auth/network-request-failed':
      return 'Erreur réseau. Vérifie ta connexion Internet.';
    case 'auth/invalid-api-key':
      return 'Clé API Firebase invalide ou manquante.';
    case 'auth/user-disabled':
      return 'Ce compte professeur est désactivé dans Firebase Auth.';
    default:
      return PROF_WRONG_CREDENTIALS_MESSAGE;
  }
}

export function getProfFirebaseConfigError(params: {
  hasAuth: boolean;
  projectId?: string | null;
  expectedProjectId?: string;
}): string | null {
  const expected = String(params.expectedProjectId ?? 'info-f6979').trim().toLowerCase();
  const actual = String(params.projectId ?? '').trim().toLowerCase();
  if (!params.hasAuth) {
    return `Firebase Auth n’est pas initialisé pour ${expected}. Vérifie la variable VITE_FIREBASE_API_KEY ou NEXT_PUBLIC_FIREBASE_API_KEY puis redéploie.`;
  }
  if (actual && actual !== expected) {
    return `Mauvais projet Firebase configuré (${actual}). Le projet attendu est ${expected}.`;
  }
  return null;
}
