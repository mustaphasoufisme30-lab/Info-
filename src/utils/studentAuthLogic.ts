export const STUDENT_AUTH_MESSAGES = {
  empty: 'Entre ton code secret pour te connecter.',
  incorrect: 'Code secret incorrect.',
  locked: "Trop d'essais, attends 5 minutes.",
  forgotHint: 'Code oublié ? Demande à ton prof de te donner un nouveau code.',
  serviceUnavailable: 'Connexion impossible pour le moment. Vérifie ta connexion Internet.',
} as const;

export const ELEVE_STORAGE_KEY = 'eleve';

export const MAX_FAILED_LOGIN_ATTEMPTS = 3;
export const LOGIN_LOCKOUT_DURATION_MS = 5 * 60 * 1000; // 5 minutes

export interface StoredEleveSession {
  id: string;
  Nom: string;
  Prénom: string;
  Classe: string;
  CodeEleve: string;
  groupe?: string;
  avatar?: string;
}

export function normalizeSecretCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
}

export function compactSecretCode(raw: unknown): string {
  return normalizeSecretCode(raw).replace(/-/g, '');
}

function readStringField(data: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const value = data[key];
    if (typeof value === 'string' && value.trim()) {
      return value.trim();
    }
  }
  return '';
}

export function buildStoredEleveFromDoc(
  id: string,
  data: Record<string, unknown>
): StoredEleveSession {
  return {
    id,
    Nom: readStringField(data, ['Nom', 'nom']),
    Prénom: readStringField(data, ['Prénom', 'Prenom', 'prenom']),
    Classe: readStringField(data, ['Classe', 'classe']),
    CodeEleve: readStringField(data, ['CodeEleve', 'codeEleve']).toUpperCase(),
    groupe: readStringField(data, ['Groupe', 'groupe']) || undefined,
    avatar: readStringField(data, ['avatar']) || undefined,
  };
}

export function formatEleveWelcome(
  eleve: Partial<StoredEleveSession> & {
    nom?: string;
    prenom?: string;
    classe?: string;
  }
): string {
  const nom = (eleve.Nom ?? eleve.nom ?? '').trim();
  const prenom = (eleve.Prénom ?? eleve.prenom ?? '').trim();
  const classe = (eleve.Classe ?? eleve.classe ?? '').trim();
  const fullName = [nom, prenom].filter(Boolean).join(' ').trim();
  if (fullName && classe) return `Bienvenue ${fullName} - ${classe}`;
  if (fullName) return `Bienvenue ${fullName}`;
  return 'Bienvenue';
}

export function saveEleveToLocalStorage(
  eleve: StoredEleveSession,
  storage: Pick<Storage, 'setItem'> | undefined =
    typeof window !== 'undefined' ? window.localStorage : undefined
): void {
  if (!storage) return;
  try {
    storage.setItem(ELEVE_STORAGE_KEY, JSON.stringify(eleve));
  } catch {
    // Ignore storage quota/access errors
  }
}

export function loadEleveFromLocalStorage(
  storage: Pick<Storage, 'getItem'> | undefined =
    typeof window !== 'undefined' ? window.localStorage : undefined
): StoredEleveSession | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(ELEVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredEleveSession>;
    if (!parsed || typeof parsed.id !== 'string' || !parsed.id.trim()) return null;
    return {
      id: parsed.id,
      Nom: typeof parsed.Nom === 'string' ? parsed.Nom : '',
      Prénom: typeof parsed.Prénom === 'string' ? parsed.Prénom : '',
      Classe: typeof parsed.Classe === 'string' ? parsed.Classe : '',
      CodeEleve: typeof parsed.CodeEleve === 'string' ? parsed.CodeEleve : '',
      groupe: typeof parsed.groupe === 'string' ? parsed.groupe : undefined,
      avatar: typeof parsed.avatar === 'string' ? parsed.avatar : undefined,
    };
  } catch {
    return null;
  }
}

export function clearEleveFromLocalStorage(
  storage: Pick<Storage, 'removeItem'> | undefined =
    typeof window !== 'undefined' ? window.localStorage : undefined
): void {
  if (!storage) return;
  try {
    storage.removeItem(ELEVE_STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
}

function sanitizeToken(value: string, fallback: string): string {
  const cleaned = (value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  return cleaned || fallback;
}

function randomFourDigits(): number {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    const arr = new Uint32Array(1);
    globalThis.crypto.getRandomValues(arr);
    return 1000 + (arr[0] % 9000);
  }
  return Math.floor(1000 + Math.random() * 9000);
}

/**
 * Generates a unique secret code for a student, verifying against existing codes
 * and regenerating automatically on collision.
 */
export function generateUniqueSecretCode(input: {
  prenom: string;
  classe: string;
  existingCodes: string[];
  forcedFourDigitNumber?: number;
  maxAttempts?: number;
}): string {
  const cleanPrenom = sanitizeToken(input.prenom, 'ELEVE');
  const cleanClasse = sanitizeToken(input.classe, '1APIC');
  const takenCodes = new Set(input.existingCodes.map((c) => normalizeSecretCode(c)).filter(Boolean));
  const maxAttempts = input.maxAttempts ?? 100;

  if (typeof input.forcedFourDigitNumber === 'number' && Number.isFinite(input.forcedFourDigitNumber)) {
    const num = Math.max(1000, Math.min(9999, Math.floor(input.forcedFourDigitNumber)));
    const forced = `${cleanPrenom}-${cleanClasse}-${num}`;
    if (!takenCodes.has(forced)) {
      return forced;
    }
  }

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const candidate = `${cleanPrenom}-${cleanClasse}-${randomFourDigits()}`;
    if (!takenCodes.has(candidate)) {
      return candidate;
    }
  }

  const suffix =
    typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues
      ? String(100000 + (globalThis.crypto.getRandomValues(new Uint32Array(1))[0] % 900000))
      : `${Date.now().toString().slice(-6)}`;
  return `${cleanPrenom}-${cleanClasse}-${suffix}`;
}

export interface RateLimitEntry {
  failures: number;
  lockedUntilMs: number;
  lastAttemptMs: number;
}

export interface LoginRateLimiter {
  isLocked: (key: string, nowMs?: number) => { locked: boolean; retryAfterSeconds: number };
  recordFailure: (
    key: string,
    nowMs?: number
  ) => { failures: number; locked: boolean; retryAfterSeconds: number };
  reset: (key: string) => void;
  getState: (key: string) => RateLimitEntry | undefined;
}

export function createLoginRateLimiter(
  maxAttempts = MAX_FAILED_LOGIN_ATTEMPTS,
  lockoutMs = LOGIN_LOCKOUT_DURATION_MS
): LoginRateLimiter {
  const entries = new Map<string, RateLimitEntry>();

  const pruneExpired = (key: string, nowMs: number): RateLimitEntry | undefined => {
    const entry = entries.get(key);
    if (!entry) return undefined;
    if (entry.lockedUntilMs > 0 && nowMs >= entry.lockedUntilMs) {
      entries.delete(key);
      return undefined;
    }
    return entry;
  };

  return {
    isLocked(key, nowMs = Date.now()) {
      const entry = pruneExpired(key, nowMs);
      if (entry && entry.lockedUntilMs > nowMs) {
        return {
          locked: true,
          retryAfterSeconds: Math.max(1, Math.ceil((entry.lockedUntilMs - nowMs) / 1000)),
        };
      }
      return { locked: false, retryAfterSeconds: 0 };
    },

    recordFailure(key, nowMs = Date.now()) {
      const current = pruneExpired(key, nowMs);
      const nextFailures = (current?.failures ?? 0) + 1;
      const locked = nextFailures >= maxAttempts;
      const lockedUntilMs = locked ? nowMs + lockoutMs : 0;
      entries.set(key, {
        failures: nextFailures,
        lockedUntilMs,
        lastAttemptMs: nowMs,
      });
      return {
        failures: nextFailures,
        locked,
        retryAfterSeconds: locked ? Math.ceil(lockoutMs / 1000) : 0,
      };
    },

    reset(key) {
      entries.delete(key);
    },

    getState(key) {
      return entries.get(key);
    },
  };
}
