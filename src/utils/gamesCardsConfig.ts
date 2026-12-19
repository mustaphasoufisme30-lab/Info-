import type { GameResultRecord, NiveauClasse } from '../types';
import type { GameCategoryId } from './gamesSessionLogic';
import type { GameDifficulty } from './gamesLogic';
import {
  DEFAULT_GAME_UNLOCK_THRESHOLDS,
  sanitizeGameUnlockThresholds,
  type GameUnlockThresholds,
} from './gamesUnlockLogic';

export type GameCategoryAccessStatus = 'open' | 'locked';
export type GameCategoryStatusesMap = Record<GameCategoryId, GameCategoryAccessStatus>;

export type GameCardColorKey = 'bleu' | 'vert' | 'orange' | 'violet' | 'turquoise';

export interface GameCardVisualTheme {
  colorKey: GameCardColorKey;
  cardGradientClass: string;
  cardBorderClass: string;
  cardShadowClass: string;
  circleBgClass: string;
  titleTextClass: string;
  xpPillClass: string;
  progressFillClass: string;
  progressTrackClass: string;
  ringFocusClass: string;
}

export interface GameCardConfig {
  id: GameCategoryId;
  order: number;
  title: string;
  description: string;
  colorKey: GameCardColorKey;
  maxXp: number;
  defaultStatus: GameCategoryAccessStatus;
  theme: GameCardVisualTheme;
}

const CARD_THEMES: Record<GameCardColorKey, GameCardVisualTheme> = {
  bleu: {
    colorKey: 'bleu',
    cardGradientClass: 'bg-gradient-to-br from-sky-50 via-blue-50 to-blue-100/90',
    cardBorderClass: 'border-blue-300',
    cardShadowClass: 'shadow-[0_10px_28px_-12px_rgba(37,99,235,0.28)] hover:shadow-[0_16px_34px_-12px_rgba(37,99,235,0.38)]',
    circleBgClass: 'bg-gradient-to-br from-blue-500 to-blue-700 text-white shadow-sm',
    titleTextClass: 'text-blue-950',
    xpPillClass: 'bg-white/85 border-blue-200 text-blue-900',
    progressFillClass: 'bg-gradient-to-r from-blue-500 to-sky-500',
    progressTrackClass: 'bg-blue-200/70',
    ringFocusClass: 'focus-visible:ring-blue-600',
  },
  vert: {
    colorKey: 'vert',
    cardGradientClass: 'bg-gradient-to-br from-emerald-50 via-green-50 to-emerald-100/90',
    cardBorderClass: 'border-emerald-300',
    cardShadowClass: 'shadow-[0_10px_28px_-12px_rgba(5,150,105,0.28)] hover:shadow-[0_16px_34px_-12px_rgba(5,150,105,0.38)]',
    circleBgClass: 'bg-gradient-to-br from-emerald-500 to-green-700 text-white shadow-sm',
    titleTextClass: 'text-emerald-950',
    xpPillClass: 'bg-white/85 border-emerald-200 text-emerald-900',
    progressFillClass: 'bg-gradient-to-r from-emerald-500 to-green-500',
    progressTrackClass: 'bg-emerald-200/70',
    ringFocusClass: 'focus-visible:ring-emerald-600',
  },
  orange: {
    colorKey: 'orange',
    cardGradientClass: 'bg-gradient-to-br from-amber-50 via-orange-50 to-orange-100/90',
    cardBorderClass: 'border-orange-300',
    cardShadowClass: 'shadow-[0_10px_28px_-12px_rgba(234,88,12,0.28)] hover:shadow-[0_16px_34px_-12px_rgba(234,88,12,0.38)]',
    circleBgClass: 'bg-gradient-to-br from-orange-400 to-orange-600 text-white shadow-sm',
    titleTextClass: 'text-orange-950',
    xpPillClass: 'bg-white/85 border-orange-200 text-orange-900',
    progressFillClass: 'bg-gradient-to-r from-orange-400 to-amber-500',
    progressTrackClass: 'bg-orange-200/70',
    ringFocusClass: 'focus-visible:ring-orange-500',
  },
  violet: {
    colorKey: 'violet',
    cardGradientClass: 'bg-gradient-to-br from-violet-50 via-purple-50 to-purple-100/90',
    cardBorderClass: 'border-purple-300',
    cardShadowClass: 'shadow-[0_10px_28px_-12px_rgba(124,58,237,0.28)] hover:shadow-[0_16px_34px_-12px_rgba(124,58,237,0.38)]',
    circleBgClass: 'bg-gradient-to-br from-violet-500 to-purple-700 text-white shadow-sm',
    titleTextClass: 'text-purple-950',
    xpPillClass: 'bg-white/85 border-purple-200 text-purple-900',
    progressFillClass: 'bg-gradient-to-r from-violet-500 to-purple-500',
    progressTrackClass: 'bg-purple-200/70',
    ringFocusClass: 'focus-visible:ring-purple-600',
  },
  turquoise: {
    colorKey: 'turquoise',
    cardGradientClass: 'bg-gradient-to-br from-cyan-50 via-teal-50 to-teal-100/90',
    cardBorderClass: 'border-teal-300',
    cardShadowClass: 'shadow-[0_10px_28px_-12px_rgba(13,148,136,0.28)] hover:shadow-[0_16px_34px_-12px_rgba(13,148,136,0.38)]',
    circleBgClass: 'bg-gradient-to-br from-teal-500 to-cyan-700 text-white shadow-sm',
    titleTextClass: 'text-teal-950',
    xpPillClass: 'bg-white/85 border-teal-200 text-teal-900',
    progressFillClass: 'bg-gradient-to-r from-teal-500 to-cyan-500',
    progressTrackClass: 'bg-teal-200/70',
    ringFocusClass: 'focus-visible:ring-teal-600',
  },
};

/**
 * Exact 8 cards configuration in required order.
 * Default XP values match official thresholds:
 * 40 + 100 + 160 + 220 + 280 + 340 + 400 + 460 = 2 000 XP.
 */
export const GAME_CARDS_CONFIG: GameCardConfig[] = [
  {
    id: 'culture',
    order: 1,
    title: 'Culture informatique',
    description: "Matériel, logiciels, système d'exploitation et réseaux.",
    colorKey: 'bleu',
    maxXp: DEFAULT_GAME_UNLOCK_THRESHOLDS.culture,
    defaultStatus: 'open',
    theme: CARD_THEMES.bleu,
  },
  {
    id: 'html_css',
    order: 2,
    title: 'Défis HTML / CSS',
    description: 'Compléter du code et créer des pages Web.',
    colorKey: 'vert',
    maxXp: DEFAULT_GAME_UNLOCK_THRESHOLDS.html_css,
    defaultStatus: 'open',
    theme: CARD_THEMES.vert,
  },
  {
    id: 'scratch',
    order: 3,
    title: 'Défis Scratch',
    description: 'Programmer des animations et résoudre des problèmes.',
    colorKey: 'orange',
    maxXp: DEFAULT_GAME_UNLOCK_THRESHOLDS.scratch,
    defaultStatus: 'open',
    theme: CARD_THEMES.orange,
  },
  {
    id: 'python',
    order: 4,
    title: 'Défis Python',
    description: 'Variables, conditions, boucles et algorithmes.',
    colorKey: 'violet',
    maxXp: DEFAULT_GAME_UNLOCK_THRESHOLDS.python,
    defaultStatus: 'locked',
    theme: CARD_THEMES.violet,
  },
  {
    id: 'excel',
    order: 5,
    title: 'Défis Excel',
    description: 'Formules, calculs, tableaux et fonctions.',
    colorKey: 'turquoise',
    maxXp: DEFAULT_GAME_UNLOCK_THRESHOLDS.excel,
    defaultStatus: 'open',
    theme: CARD_THEMES.turquoise,
  },
  {
    id: 'robotique',
    order: 6,
    title: 'Robotique',
    description: 'Programmer un robot et résoudre des missions.',
    colorKey: 'violet',
    maxXp: DEFAULT_GAME_UNLOCK_THRESHOLDS.robotique,
    defaultStatus: 'locked',
    theme: CARD_THEMES.violet,
  },
  {
    id: 'cybersecurite',
    order: 7,
    title: 'Cybersécurité',
    description: 'Mots de passe, phishing et sécurité Internet.',
    colorKey: 'vert',
    maxXp: DEFAULT_GAME_UNLOCK_THRESHOLDS.cybersecurite,
    defaultStatus: 'locked',
    theme: CARD_THEMES.vert,
  },
  {
    id: 'logique',
    order: 8,
    title: 'Logique et algorithmes',
    description: 'Énigmes, organigrammes et raisonnement.',
    colorKey: 'bleu',
    maxXp: DEFAULT_GAME_UNLOCK_THRESHOLDS.logique,
    defaultStatus: 'locked',
    theme: CARD_THEMES.bleu,
  },
];

export const TOTAL_GAME_MAX_XP = GAME_CARDS_CONFIG.reduce((sum, c) => sum + c.maxXp, 0);

/**
 * Returns the live XP cap/threshold per category synced with teacher overrides (`schools/{id}.gameUnlockThresholds`).
 */
export function getEffectiveCategoryXpThresholds(rawThresholds?: unknown): GameUnlockThresholds {
  return sanitizeGameUnlockThresholds(rawThresholds);
}

/**
 * Computes the total XP sum across all 8 categories using live teacher-configured thresholds.
 */
export function getEffectiveTotalGameMaxXp(rawThresholds?: unknown): number {
  const map = sanitizeGameUnlockThresholds(rawThresholds);
  return GAME_CARDS_CONFIG.reduce((sum, c) => sum + map[c.id], 0);
}

export const GAME_CATEGORY_MAX_XP_MAP: Record<GameCategoryId, number> = GAME_CARDS_CONFIG.reduce(
  (acc, c) => {
    acc[c.id] = c.maxXp;
    return acc;
  },
  {} as Record<GameCategoryId, number>
);

export const DEFAULT_GAME_CATEGORY_STATUSES: GameCategoryStatusesMap = GAME_CARDS_CONFIG.reduce(
  (acc, c) => {
    acc[c.id] = c.defaultStatus;
    return acc;
  },
  {} as GameCategoryStatusesMap
);

export function getGameCardConfig(id: GameCategoryId): GameCardConfig {
  return GAME_CARDS_CONFIG.find((c) => c.id === id) ?? GAME_CARDS_CONFIG[0];
}

/**
 * Safely normalizes a centralized status map from Firestore (`schools/{id}.gameCategoryStatuses`).
 * Each category status is independent. Missing or invalid entries fall back to `DEFAULT_GAME_CATEGORY_STATUSES`.
 */
export function sanitizeGameCategoryStatuses(raw: unknown): GameCategoryStatusesMap {
  const out: GameCategoryStatusesMap = { ...DEFAULT_GAME_CATEGORY_STATUSES };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return out;
  }
  const source = raw as Record<string, unknown>;
  for (const cfg of GAME_CARDS_CONFIG) {
    const val = source[cfg.id];
    if (val === 'open' || val === 'locked') {
      out[cfg.id] = val;
    }
  }
  return out;
}

export type GameCategoryOverrideStatus = 'open' | 'locked';
export type GameCategoryOverridesMap = Partial<Record<GameCategoryId, GameCategoryOverrideStatus>>;

/**
 * Safely reads ONLY explicit teacher overrides ('open' | 'locked') from Firestore
 * (`schools/{id}.gameCategoryStatuses`). Categories omitted or set to 'auto' follow
 * automatic XP unlocking (`officialXp >= threshold` sequentially 1 -> 8).
 */
export function sanitizeGameCategoryOverrides(raw: unknown): GameCategoryOverridesMap {
  const out: GameCategoryOverridesMap = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return out;
  }
  const source = raw as Record<string, unknown>;
  for (const cfg of GAME_CARDS_CONFIG) {
    const val = source[cfg.id];
    if (val === 'open' || val === 'locked') {
      out[cfg.id] = val;
    }
  }
  return out;
}

/**
 * Resolves the effective live access status ('open' | 'locked') for all 8 categories:
 * 1. Explicit teacher override 'open' -> ALWAYS 'open' (accessible immediately, even for testing).
 * 2. Explicit teacher override 'locked' -> ALWAYS 'locked' (blocked immediately for students, even if XP >= threshold).
 * 3. No override ('auto') -> follows automatic XP unlock for logged-in students (else 'locked').
 */
export function resolveEffectiveCategoryStatuses(input: {
  hasStudent: boolean;
  unlockById: Partial<Record<GameCategoryId, { unlocked: boolean }>>;
  teacherOverrides?: unknown;
}): {
  statuses: GameCategoryStatusesMap;
  overrides: GameCategoryOverridesMap;
} {
  const overrides = sanitizeGameCategoryOverrides(input.teacherOverrides);
  const statuses = {} as GameCategoryStatusesMap;

  for (const cfg of GAME_CARDS_CONFIG) {
    const override = overrides[cfg.id];
    if (override === 'open') {
      statuses[cfg.id] = 'open';
    } else if (override === 'locked') {
      statuses[cfg.id] = 'locked';
    } else {
      statuses[cfg.id] = input.hasStudent && input.unlockById[cfg.id]?.unlocked ? 'open' : 'locked';
    }
  }

  return { statuses, overrides };
}

/**
 * Updates ONE category override independently ('open', 'locked', or 'auto' to remove override).
 */
export function setSingleCategoryOverride(
  current: GameCategoryOverridesMap,
  categoryId: GameCategoryId,
  mode: 'auto' | 'open' | 'locked'
): GameCategoryOverridesMap {
  const next: GameCategoryOverridesMap = { ...current };
  if (mode === 'auto') {
    delete next[categoryId];
  } else {
    next[categoryId] = mode;
  }
  return next;
}

/**
 * Toggles ONE category status independently without altering any other category.
 */
export function toggleSingleCategoryStatus(
  current: GameCategoryStatusesMap,
  categoryId: GameCategoryId,
  nextStatus?: GameCategoryAccessStatus
): GameCategoryStatusesMap {
  const target = nextStatus ?? (current[categoryId] === 'open' ? 'locked' : 'open');
  return {
    ...current,
    [categoryId]: target,
  };
}

/**
 * Computes the unique reward key for a completed game challenge combo.
 * Prevents awarding duplicate XP when repeating the same challenge.
 */
export function buildGameXpRewardKey(
  categoryId: GameCategoryId,
  level: NiveauClasse,
  difficulty: GameDifficulty
): string {
  return `${categoryId}:${level}:${difficulty}`;
}

const DIFFICULTY_MAX_REWARD: Record<GameDifficulty, number> = {
  facile: 20,
  moyen: 35,
  difficile: 50,
};

/**
 * Computes earned game XP for a genuinely completed round based on difficulty & score %.
 * Anti-cheat rules:
 * - Returns 0 if round is not completed or accuracy is 0.
 * - Never exceeds the category's remaining cap.
 */
export function computeGameRoundXpAward(input: {
  categoryId: GameCategoryId;
  difficulty: GameDifficulty;
  percent: number;
  completed: boolean;
  thresholds?: unknown;
}): number {
  if (!input.completed) return 0;
  const pct = Number(input.percent);
  if (!Number.isFinite(pct) || pct <= 0) return 0;
  const clampedPct = Math.min(100, Math.max(0, pct));
  const baseMax = DIFFICULTY_MAX_REWARD[input.difficulty] ?? 20;
  const raw = Math.round((baseMax * clampedPct) / 100);
  const thresholdMap = input.thresholds
    ? sanitizeGameUnlockThresholds(input.thresholds)
    : GAME_CATEGORY_MAX_XP_MAP;
  const catCap = thresholdMap[input.categoryId] ?? 40;
  return Math.max(0, Math.min(catCap, raw));
}

export interface CategoryGameXpProgress {
  categoryId: GameCategoryId;
  earnedXp: number;
  maxXp: number;
  remainingXp: number;
  percent: number;
  completedCombosCount: number;
}

export interface StudentGameXpProgressSummary {
  totalEarnedXp: number;
  totalMaxXp: number;
  totalRemainingXp: number;
  overallPercent: number;
  rewardKeys: string[];
  byCategory: Record<GameCategoryId, CategoryGameXpProgress>;
}

/**
 * Aggregates student `gameXp` / `game_progress` from completed `game_results`:
 * - Strictly deduplicated by unique `(categoryId, level, difficulty)` keeping only the BEST reward.
 * - Uses live teacher-configured thresholds when provided (defaults: 40/100/160/220/280/340/400/460, total 2 000 XP).
 * - NEVER modifies school grades, /20 average, evaluations, workshops, or existing badges.
 */
export function computeStudentGameXpProgress(
  records: GameResultRecord[],
  rawThresholds?: unknown
): StudentGameXpProgressSummary {
  const effectiveThresholds = sanitizeGameUnlockThresholds(rawThresholds);
  const totalMaxXp = GAME_CARDS_CONFIG.reduce((sum, c) => sum + effectiveThresholds[c.id], 0);

  // Best XP earned per unique challenge combo (prevents infinite replay farming)
  const bestByRewardKey = new Map<string, { categoryId: GameCategoryId; xp: number }>();

  for (const r of records) {
    if (!r || typeof r.categoryId !== 'string') continue;
    const catCfg = GAME_CARDS_CONFIG.find((c) => c.id === r.categoryId);
    if (!catCfg) continue;
    if (!r.total || r.total <= 0) continue; // Ignore unfinished or empty attempts

    const difficulty: GameDifficulty =
      r.difficulty === 'moyen' || r.difficulty === 'difficile' ? r.difficulty : 'facile';
    const computedXp =
      typeof r.gameXpEarned === 'number' && Number.isFinite(r.gameXpEarned) && r.gameXpEarned >= 0
        ? Math.round(r.gameXpEarned)
        : computeGameRoundXpAward({
            categoryId: catCfg.id,
            difficulty,
            percent: r.percent,
            completed: true,
            thresholds: effectiveThresholds,
          });
    if (computedXp <= 0) continue;

    const key = buildGameXpRewardKey(catCfg.id, r.level, difficulty);
    const prev = bestByRewardKey.get(key);
    if (!prev || computedXp > prev.xp) {
      bestByRewardKey.set(key, { categoryId: catCfg.id, xp: computedXp });
    }
  }

  const rawByCat = {} as Record<GameCategoryId, { xp: number; count: number }>;
  for (const cfg of GAME_CARDS_CONFIG) {
    rawByCat[cfg.id] = { xp: 0, count: 0 };
  }
  for (const entry of bestByRewardKey.values()) {
    rawByCat[entry.categoryId].xp += entry.xp;
    rawByCat[entry.categoryId].count += 1;
  }

  const byCategory = {} as Record<GameCategoryId, CategoryGameXpProgress>;
  let totalEarned = 0;

  for (const cfg of GAME_CARDS_CONFIG) {
    const catMax = effectiveThresholds[cfg.id];
    const cappedCatXp = Math.min(catMax, Math.max(0, rawByCat[cfg.id].xp));
    const roomLeftGlobal = Math.max(0, totalMaxXp - totalEarned);
    const finalCatXp = Math.min(cappedCatXp, roomLeftGlobal);
    totalEarned += finalCatXp;

    byCategory[cfg.id] = {
      categoryId: cfg.id,
      earnedXp: finalCatXp,
      maxXp: catMax,
      remainingXp: Math.max(0, catMax - finalCatXp),
      percent: catMax > 0 ? Math.min(100, Math.round((finalCatXp / catMax) * 100)) : 0,
      completedCombosCount: rawByCat[cfg.id].count,
    };
  }

  return {
    totalEarnedXp: Math.min(totalMaxXp, totalEarned),
    totalMaxXp,
    totalRemainingXp: Math.max(0, totalMaxXp - totalEarned),
    overallPercent:
      totalMaxXp > 0 ? Math.min(100, Math.round((totalEarned / totalMaxXp) * 100)) : 0,
    rewardKeys: Array.from(bestByRewardKey.keys()).sort(),
    byCategory,
  };
}
