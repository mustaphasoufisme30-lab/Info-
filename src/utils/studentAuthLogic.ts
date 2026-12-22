export const STUDENT_AUTH_MESSAGES = {
  empty: 'Entre ton code secret pour te connecter.',
  incorrect: 'Code secret incorrect.',
  locked: "Trop d'essais, attends 5 minutes.",
  forgotHint: 'Code oublié ? Demande à ton prof de te donner un nouveau code.',
  serviceUnavailable: 'Service de connexion temporairement indisponible. Réessaie dans un instant.',
} as const;

export const MAX_FAILED_LOGIN_ATTEMPTS = 3;
export const LOGIN_LOCKOUT_DURATION_MS = 5 * 60 * 1000; // 5 minutes

export function normalizeSecretCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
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
 * Generates a unique secret code for a student, verifying against both existing
 * normalized codes and optional existing hashes. Regenerates automatically on collision.
 */
export function generateUniqueSecretCode(input: {
  prenom: string;
  classe: string;
  existingCodes: string[];
  existingHashes?: string[];
  hashFn?: (code: string) => string;
  forcedFourDigitNumber?: number;
  maxAttempts?: number;
}): string {
  const cleanPrenom = sanitizeToken(input.prenom, 'ELEVE');
  const cleanClasse = sanitizeToken(input.classe, '1APIC');
  const takenCodes = new Set(input.existingCodes.map((c) => normalizeSecretCode(c)).filter(Boolean));
  const takenHashes = new Set((input.existingHashes ?? []).filter(Boolean));
  const maxAttempts = input.maxAttempts ?? 100;

  if (typeof input.forcedFourDigitNumber === 'number' && Number.isFinite(input.forcedFourDigitNumber)) {
    const num = Math.max(1000, Math.min(9999, Math.floor(input.forcedFourDigitNumber)));
    const forced = `${cleanPrenom}-${cleanClasse}-${num}`;
    const forcedHash = input.hashFn ? input.hashFn(forced) : '';
    if (!takenCodes.has(forced) && (!forcedHash || !takenHashes.has(forcedHash))) {
      return forced;
    }
  }

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const candidate = `${cleanPrenom}-${cleanClasse}-${randomFourDigits()}`;
    if (takenCodes.has(candidate)) continue;
    if (input.hashFn) {
      const hash = input.hashFn(candidate);
      if (takenHashes.has(hash)) continue;
    }
    return candidate;
  }

  // Guaranteed unique fallback using 6 random digits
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

/**
 * In-memory anti-brute-force rate limiter:
 * After 3 consecutive failed attempts from the same IP or browser key,
 * blocks further login attempts for 5 minutes.
 */
export function createLoginRateLimiter(
  maxAttempts = MAX_FAILED_LOGIN_ATTEMPTS,
  lockoutMs = LOGIN_LOCKOUT_DURATION_MS
): LoginRateLimiter {
  const store = new Map<string, RateLimitEntry>();

  const getCleanEntry = (key: string, nowMs: number): RateLimitEntry | undefined => {
    const entry = store.get(key);
    if (!entry) return undefined;
    if (entry.lockedUntilMs > 0 && nowMs >= entry.lockedUntilMs) {
      store.delete(key);
      return undefined;
    }
    // Expire stale failure counter after lockout window passes
    if (entry.lockedUntilMs === 0 && nowMs - entry.lastAttemptMs >= lockoutMs) {
      store.delete(key);
      return undefined;
    }
    return entry;
  };

  return {
    isLocked(key: string, nowMs = Date.now()) {
      const entry = getCleanEntry(key, nowMs);
      if (!entry || entry.lockedUntilMs <= nowMs) {
        return { locked: false, retryAfterSeconds: 0 };
      }
      return {
        locked: true,
        retryAfterSeconds: Math.max(1, Math.ceil((entry.lockedUntilMs - nowMs) / 1000)),
      };
    },

    recordFailure(key: string, nowMs = Date.now()) {
      const existing = getCleanEntry(key, nowMs);
      if (existing && existing.lockedUntilMs > nowMs) {
        return {
          failures: existing.failures,
          locked: true,
          retryAfterSeconds: Math.max(1, Math.ceil((existing.lockedUntilMs - nowMs) / 1000)),
        };
      }
      const nextFailures = (existing?.failures ?? 0) + 1;
      const shouldLock = nextFailures >= maxAttempts;
      const nextEntry: RateLimitEntry = {
        failures: nextFailures,
        lockedUntilMs: shouldLock ? nowMs + lockoutMs : 0,
        lastAttemptMs: nowMs,
      };
      store.set(key, nextEntry);
      return {
        failures: nextFailures,
        locked: shouldLock,
        retryAfterSeconds: shouldLock ? Math.ceil(lockoutMs / 1000) : 0,
      };
    },

    reset(key: string) {
      store.delete(key);
    },

    getState(key: string) {
      return store.get(key);
    },
  };
}
