import {
  GAME_CATEGORIES,
  type GameCategoryDefinition,
  type GameCategoryId,
} from './gamesSessionLogic';

export const MIN_GAME_UNLOCK_XP = 0;
export const MAX_GAME_UNLOCK_XP = 50_000;

/**
 * Official default XP thresholds in exact sequential unlock order:
 * 1. Culture informatique : 40 XP
 * 2. HTML / CSS : 100 XP
 * 3. Scratch : 160 XP
 * 4. Python : 220 XP
 * 5. Excel : 280 XP
 * 6. Robotique : 340 XP
 * 7. Cybersécurité : 400 XP
 * 8. Logique et algorithmes : 460 XP
 */
export const DEFAULT_GAME_UNLOCK_THRESHOLDS: Record<GameCategoryId, number> = {
  culture: 40,
  html_css: 100,
  scratch: 160,
  python: 220,
  excel: 280,
  robotique: 340,
  cybersecurite: 400,
  logique: 460,
};

export const VALID_GAME_CATEGORY_IDS: GameCategoryId[] = GAME_CATEGORIES.map((c) => c.id);

const VALID_GAME_CATEGORY_SET = new Set<string>(VALID_GAME_CATEGORY_IDS);

export type GameUnlockThresholds = Record<GameCategoryId, number>;

export interface GameCategoryUnlockStatus {
  category: GameCategoryDefinition;
  id: GameCategoryId;
  order: number;
  threshold: number;
  unlocked: boolean;
  permanentlyUnlocked: boolean;
  newlyUnlocked: boolean;
  isNextToUnlock: boolean;
  xpMissing: number;
  progressPercent: number;
  /** True when the student meets the XP threshold but an earlier category is still locked. */
  hasEnoughXpButBlocked: boolean;
  /** First earlier locked category blocking sequential access (if any). */
  blockedByCategoryId: GameCategoryId | null;
  blockedByCategoryTitle: string | null;
  blockedByOrder: number | null;
  blockedByThreshold: number | null;
}

export interface GameUnlockEvaluation {
  officialXp: number;
  thresholds: GameUnlockThresholds;
  categories: GameCategoryUnlockStatus[];
  unlockedIds: GameCategoryId[];
  persistedUnlockedIds: GameCategoryId[];
  newlyUnlockedIds: GameCategoryId[];
  unlockedCount: number;
  totalCount: number;
  allUnlocked: boolean;
  nextLockedCategory: GameCategoryUnlockStatus | null;
  /** True when the persisted list needs to be updated with newly unlocked categories. */
  needsPersistenceSync: boolean;
}

export function isValidGameCategoryId(value: unknown): value is GameCategoryId {
  return typeof value === 'string' && VALID_GAME_CATEGORY_SET.has(value.trim());
}

/**
 * Normalizes any XP value into a safe non-negative number (rounded to 1 decimal max, matching xpLogic).
 */
export function normalizeOfficialXp(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.round(num * 10) / 10;
}

/**
 * Reads persisted unlocked categories safely and orders them in the canonical 1..8 sequence.
 */
export function sanitizeUnlockedGameCategories(raw: unknown): GameCategoryId[] {
  if (!Array.isArray(raw)) return [];
  const found = new Set<GameCategoryId>();
  for (const item of raw) {
    if (isValidGameCategoryId(item)) {
      found.add(item.trim() as GameCategoryId);
    }
  }
  return VALID_GAME_CATEGORY_IDS.filter((id) => found.has(id));
}

/**
 * Safely reads teacher-configured thresholds from Firestore, falling back to official defaults
 * for missing or invalid entries.
 */
export function sanitizeGameUnlockThresholds(raw: unknown): GameUnlockThresholds {
  const out: GameUnlockThresholds = { ...DEFAULT_GAME_UNLOCK_THRESHOLDS };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return out;
  }
  const source = raw as Record<string, unknown>;
  for (const id of VALID_GAME_CATEGORY_IDS) {
    const val = source[id];
    if (val === undefined || val === null || val === '') continue;
    const parsed = typeof val === 'string' ? Number(val.trim()) : Number(val);
    if (!Number.isFinite(parsed)) continue;
    const intVal = Math.round(parsed);
    out[id] = Math.min(MAX_GAME_UNLOCK_XP, Math.max(MIN_GAME_UNLOCK_XP, intVal));
  }
  return out;
}

/**
 * Strictly validates a threshold map submitted by a teacher or API payload.
 * Rejects NaN, negatives, decimals, or out-of-range values.
 */
export function validateGameUnlockThresholds(
  raw: unknown
): { ok: true; thresholds: GameUnlockThresholds } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Format des seuils XP invalide.' };
  }
  const source = raw as Record<string, unknown>;
  const out: GameUnlockThresholds = { ...DEFAULT_GAME_UNLOCK_THRESHOLDS };

  for (const cat of GAME_CATEGORIES) {
    if (!Object.prototype.hasOwnProperty.call(source, cat.id)) {
      continue;
    }
    const rawVal = source[cat.id];
    if (typeof rawVal === 'boolean' || rawVal === null || rawVal === undefined || rawVal === '') {
      return {
        ok: false,
        error: `Seuil XP manquant pour ${cat.order}. ${cat.title}.`,
      };
    }
    const num = typeof rawVal === 'string' ? Number(rawVal.trim()) : Number(rawVal);
    if (!Number.isFinite(num) || !Number.isInteger(num)) {
      return {
        ok: false,
        error: `Le seuil de ${cat.order}. ${cat.title} doit être un nombre entier.`,
      };
    }
    if (num < MIN_GAME_UNLOCK_XP || num > MAX_GAME_UNLOCK_XP) {
      return {
        ok: false,
        error: `Le seuil de ${cat.order}. ${cat.title} doit être compris entre ${MIN_GAME_UNLOCK_XP} et ${MAX_GAME_UNLOCK_XP} XP.`,
      };
    }
    out[cat.id] = num;
  }

  return { ok: true, thresholds: out };
}

/**
 * Merges persisted and newly unlocked categories monotonically (never removes an unlocked category).
 */
export function mergePermanentlyUnlockedCategories(
  persisted: unknown,
  newlyUnlocked: GameCategoryId[]
): GameCategoryId[] {
  const combined = new Set<GameCategoryId>([
    ...sanitizeUnlockedGameCategories(persisted),
    ...newlyUnlocked.filter(isValidGameCategoryId),
  ]);
  return VALID_GAME_CATEGORY_IDS.filter((id) => combined.has(id));
}

/**
 * Computes the strict sequential progressive unlocking state for all 8 categories:
 * - Categories unlock in exact order 1 -> 2 -> 3 -> 4 -> 5 -> 6 -> 7 -> 8.
 * - A category cannot unlock unless ALL previous categories are already unlocked.
 * - Already persisted unlocked categories remain permanently unlocked forever.
 * - Games never award XP; only officialXp from pedagogical records is consulted.
 */
export function computeGameCategoryUnlocks(input: {
  officialXp: number;
  thresholds?: unknown;
  persistedUnlockedIds?: unknown;
}): GameUnlockEvaluation {
  const officialXp = normalizeOfficialXp(input.officialXp);
  const thresholds = sanitizeGameUnlockThresholds(input.thresholds);
  const persistedUnlockedIds = sanitizeUnlockedGameCategories(input.persistedUnlockedIds);
  const persistedSet = new Set<GameCategoryId>(persistedUnlockedIds);

  const categories: GameCategoryUnlockStatus[] = [];
  const unlockedIds: GameCategoryId[] = [];
  const newlyUnlockedIds: GameCategoryId[] = [];

  let previousAllUnlocked = true;
  let firstBlocker: GameCategoryStatusRef | null = null;

  for (const cat of GAME_CATEGORIES) {
    const threshold = thresholds[cat.id];
    const alreadyPersisted = persistedSet.has(cat.id);
    const meetsXp = officialXp >= threshold;
    const unlocked = alreadyPersisted || (previousAllUnlocked && meetsXp);
    const newlyUnlocked = unlocked && !alreadyPersisted;

    const xpMissing = unlocked ? 0 : Math.max(0, Math.round((threshold - officialXp) * 10) / 10);
    const progressPercent = unlocked
      ? 100
      : threshold > 0
      ? Math.min(100, Math.round((officialXp / threshold) * 100))
      : 100;

    let isNextToUnlock = false;
    let hasEnoughXpButBlocked = false;
    let blockedByCategoryId: GameCategoryId | null = null;
    let blockedByCategoryTitle: string | null = null;
    let blockedByOrder: number | null = null;
    let blockedByThreshold: number | null = null;

    if (!unlocked) {
      if (!firstBlocker) {
        isNextToUnlock = true;
        firstBlocker = {
          id: cat.id,
          order: cat.order,
          title: cat.title,
          threshold,
        };
      } else {
        blockedByCategoryId = firstBlocker.id;
        blockedByCategoryTitle = firstBlocker.title;
        blockedByOrder = firstBlocker.order;
        blockedByThreshold = firstBlocker.threshold;
        if (meetsXp) {
          hasEnoughXpButBlocked = true;
        }
      }
      previousAllUnlocked = false;
    } else {
      unlockedIds.push(cat.id);
      if (newlyUnlocked) {
        newlyUnlockedIds.push(cat.id);
      }
    }

    categories.push({
      category: cat,
      id: cat.id,
      order: cat.order,
      threshold,
      unlocked,
      permanentlyUnlocked: alreadyPersisted,
      newlyUnlocked,
      isNextToUnlock,
      xpMissing,
      progressPercent,
      hasEnoughXpButBlocked,
      blockedByCategoryId,
      blockedByCategoryTitle,
      blockedByOrder,
      blockedByThreshold,
    });
  }

  const nextLockedCategory = categories.find((c) => c.isNextToUnlock) ?? null;

  return {
    officialXp,
    thresholds,
    categories,
    unlockedIds,
    persistedUnlockedIds,
    newlyUnlockedIds,
    unlockedCount: unlockedIds.length,
    totalCount: GAME_CATEGORIES.length,
    allUnlocked: unlockedIds.length === GAME_CATEGORIES.length,
    nextLockedCategory,
    needsPersistenceSync: newlyUnlockedIds.length > 0,
  };
}

interface GameCategoryStatusRef {
  id: GameCategoryId;
  order: number;
  title: string;
  threshold: number;
}
