import type { GameAttemptDetail, GameResultRecord, NiveauClasse } from '../types';
import type { GameDifficulty } from './gamesLogic';
import type { GameCategoryId } from './gamesSessionLogic';

export type GameStarCount = 0 | 1 | 2 | 3;

export interface GameBadgeDefinition {
  id: string;
  title: string;
  description: string;
  emoji: string;
  conditionLabel: string;
}

export interface GameTrophyDefinition {
  id: string;
  title: string;
  tier: 'bronze' | 'silver' | 'gold' | 'champion';
  description: string;
  emoji: string;
  conditionLabel: string;
}

export const GAME_BADGE_DEFINITIONS: GameBadgeDefinition[] = [
  {
    id: 'first_challenge',
    title: 'Premier défi',
    description: 'Terminer un premier jeu informatique.',
    emoji: '🎮',
    conditionLabel: '1 défi terminé',
  },
  {
    id: 'perfect_score',
    title: 'Score parfait',
    description: 'Obtenir 100 % de bonnes réponses sur un défi.',
    emoji: '💯',
    conditionLabel: '100 % sur 1 défi',
  },
  {
    id: 'star_collector_5',
    title: 'Chasseur d’étoiles',
    description: 'Cumuler au moins 5 étoiles de jeux.',
    emoji: '⭐',
    conditionLabel: '5 étoiles de jeux',
  },
  {
    id: 'star_collector_15',
    title: 'Constellation',
    description: 'Cumuler au moins 15 étoiles de jeux.',
    emoji: '🌟',
    conditionLabel: '15 étoiles de jeux',
  },
  {
    id: 'multi_explorer',
    title: 'Explorateur curieux',
    description: 'Terminer des défis dans 3 catégories différentes.',
    emoji: '🧭',
    conditionLabel: '3 catégories jouées',
  },
  {
    id: 'speed_thinker',
    title: 'Éclair logique',
    description: 'Réussir un score parfait (100 %) en moins de 45 secondes.',
    emoji: '⚡',
    conditionLabel: '100 % en < 45 s',
  },
  {
    id: 'persistent_player',
    title: 'Persévérant',
    description: 'Terminer 5 défis informatiques au total.',
    emoji: '🔥',
    conditionLabel: '5 défis terminés',
  },
  {
    id: 'hard_master',
    title: 'Maître Difficile',
    description: 'Atteindre au moins 67 % en difficulté Difficile.',
    emoji: '🧠',
    conditionLabel: '≥ 67 % en Difficile',
  },
];

export const GAME_TROPHY_DEFINITIONS: GameTrophyDefinition[] = [
  {
    id: 'bronze',
    title: 'Trophée Bronze',
    tier: 'bronze',
    description: 'Premier pas réussi dans l’arène des défis.',
    emoji: '🥉',
    conditionLabel: '1 défi terminé',
  },
  {
    id: 'silver',
    title: 'Trophée Argent',
    tier: 'silver',
    description: 'Régularité confirmée sur les défis.',
    emoji: '🥈',
    conditionLabel: '3 défis à ≥ 67 %',
  },
  {
    id: 'gold',
    title: 'Trophée Or',
    tier: 'gold',
    description: 'Maîtrise remarquable sur plusieurs parcours.',
    emoji: '🥇',
    conditionLabel: '5 défis à 100 %',
  },
  {
    id: 'champion',
    title: 'Trophée Champion',
    tier: 'champion',
    description: 'Polyvalence prouvée dans 3 catégories distinctes.',
    emoji: '🏆',
    conditionLabel: '3 catégories à ≥ 67 %',
  },
];

/**
 * Computes game-only stars (0 to 3). Never converts to pedagogical XP.
 */
export function computeGameStars(percent: number): GameStarCount {
  const safe = Number.isFinite(percent) ? percent : 0;
  if (safe >= 100) return 3;
  if (safe >= 67) return 2;
  if (safe >= 34) return 1;
  return 0;
}

/**
 * Formats elapsed time cleanly for French UI (e.g., "42 s", "1 min 08 s").
 */
export function formatGameDuration(durationSeconds: number): string {
  const secs = Math.max(0, Math.round(Number.isFinite(durationSeconds) ? durationSeconds : 0));
  if (secs < 60) return `${secs} s`;
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  if (rem === 0) return `${mins} min`;
  return `${mins} min ${String(rem).padStart(2, '0')} s`;
}

/**
 * Returns a tailored encouragement message based on game performance.
 */
export function computeGameEncouragement(input: {
  percent: number;
  isNewBest?: boolean;
  total?: number;
}): string {
  const pct = Number.isFinite(input.percent) ? input.percent : 0;
  if (pct === 100 && (input.total ?? 1) > 0) {
    return input.isNewBest
      ? 'Score parfait et nouveau record personnel ! Tu as brillé sur ce défi.'
      : 'Score parfait ! Tu maîtrises parfaitement chaque étape de ce défi.';
  }
  if (input.isNewBest && pct >= 67) {
    return 'Nouveau meilleur score personnel ! Très belle progression, continue ainsi.';
  }
  if (pct >= 67) {
    return 'Très beau résultat ! Relis l’explication des erreurs pour viser les 3 étoiles.';
  }
  if (pct >= 34) {
    return 'Bon début ! Prends le temps de lire chaque correction et retente pour améliorer ton record.';
  }
  return 'Chaque essai est une occasion d’apprendre ! Lis les explications ci-dessous puis réessaie.';
}

function sanitizeIdSegment(raw: string): string {
  return String(raw ?? '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 64);
}

/**
 * Builds a deterministic Firestore document ID / idempotency key to prevent duplicate saves.
 */
export function buildGameResultDocId(studentId: string, roundId: string): string {
  const safeStudent = sanitizeIdSegment(studentId) || 'eleve';
  const safeRound = sanitizeIdSegment(roundId) || 'round';
  return `gr_${safeStudent}_${safeRound}`;
}

export function buildGameComboKey(
  categoryId: string,
  level: string,
  difficulty: string
): string {
  return `${categoryId}:${level}:${difficulty}`;
}

export function compareBestGameResults(a: GameResultRecord, b: GameResultRecord): number {
  if (b.percent !== a.percent) return b.percent - a.percent;
  if (b.stars !== a.stars) return b.stars - a.stars;
  if (a.durationSeconds !== b.durationSeconds) return a.durationSeconds - b.durationSeconds;
  return b.completedAt.localeCompare(a.completedAt);
}

/**
 * Builds a clean, immutable GameResultRecord payload for Firestore.
 * Completely independent from pedagogical XP, school grades, and category unlocks.
 */
export function buildGameResultRecord(input: {
  studentId: string;
  studentUid?: string;
  roundId: string;
  categoryId: GameCategoryId;
  level: NiveauClasse;
  difficulty: GameDifficulty;
  durationSeconds: number;
  details: GameAttemptDetail[];
  completedAt?: string;
  isNewBest?: boolean;
}): GameResultRecord {
  const total = input.details.length;
  const correctCount = input.details.filter((d) => d.correct).length;
  const wrongCount = Math.max(0, total - correctCount);
  const percent = total > 0 ? Math.round((correctCount / total) * 100) : 0;
  const stars = computeGameStars(percent);
  const durationSeconds = Math.max(
    0,
    Math.min(36000, Math.round(Number.isFinite(input.durationSeconds) ? input.durationSeconds : 0))
  );
  const attemptKey = buildGameResultDocId(input.studentId, input.roundId);
  const completedAt = input.completedAt ?? new Date().toISOString();

  return {
    id: attemptKey,
    studentId: input.studentId.trim(),
    ...(input.studentUid?.trim() ? { studentUid: input.studentUid.trim() } : {}),
    categoryId: input.categoryId,
    level: input.level,
    difficulty: input.difficulty,
    score: correctCount,
    correctCount,
    wrongCount,
    total,
    percent,
    stars,
    durationSeconds,
    encouragement: computeGameEncouragement({ percent, total, isNewBest: input.isNewBest }),
    details: input.details.map((d) => ({
      activityId: String(d.activityId ?? ''),
      title: String(d.title ?? ''),
      correct: Boolean(d.correct),
      explanation: String(d.explanation ?? ''),
      feedbackSummary: String(d.feedbackSummary ?? ''),
    })),
    attemptKey,
    completedAt,
  };
}

/**
 * Safely normalizes raw Firestore data into a GameResultRecord.
 */
export function sanitizeGameResultRecord(
  docId: string,
  raw: Record<string, unknown>
): GameResultRecord | null {
  const studentId = typeof raw.studentId === 'string' ? raw.studentId.trim() : '';
  const categoryId = typeof raw.categoryId === 'string' ? raw.categoryId.trim() : '';
  if (!studentId || !categoryId) return null;

  const total = Math.max(0, Math.round(Number(raw.total ?? 0)));
  const correctCount = Math.max(0, Math.min(total || 100, Math.round(Number(raw.correctCount ?? raw.score ?? 0))));
  const wrongCount = Math.max(0, total > 0 ? total - correctCount : Math.round(Number(raw.wrongCount ?? 0)));
  const percent =
    total > 0
      ? Math.round((correctCount / total) * 100)
      : Math.max(0, Math.min(100, Math.round(Number(raw.percent ?? 0))));
  const rawStars = Number(raw.stars);
  const stars: GameStarCount =
    rawStars === 0 || rawStars === 1 || rawStars === 2 || rawStars === 3
      ? rawStars
      : computeGameStars(percent);
  const durationSeconds = Math.max(0, Math.round(Number(raw.durationSeconds ?? 0)));
  const levelRaw = String(raw.level ?? '1APIC');
  const level: NiveauClasse =
    levelRaw === '2APIC' || levelRaw === '3APIC' ? levelRaw : '1APIC';
  const diffRaw = String(raw.difficulty ?? 'facile');
  const difficulty: GameDifficulty =
    diffRaw === 'moyen' || diffRaw === 'difficile' ? diffRaw : 'facile';
  const detailsRaw = Array.isArray(raw.details) ? raw.details : [];
  const details: GameAttemptDetail[] = detailsRaw
    .filter((d): d is Record<string, unknown> => Boolean(d && typeof d === 'object'))
    .map((d) => ({
      activityId: String(d.activityId ?? ''),
      title: String(d.title ?? ''),
      correct: Boolean(d.correct),
      explanation: String(d.explanation ?? ''),
      feedbackSummary: String(d.feedbackSummary ?? ''),
    }));

  const attemptKey =
    typeof raw.attemptKey === 'string' && raw.attemptKey.trim()
      ? raw.attemptKey.trim()
      : docId;

  return {
    id: docId,
    studentId,
    ...(typeof raw.studentUid === 'string' && raw.studentUid.trim()
      ? { studentUid: raw.studentUid.trim() }
      : {}),
    categoryId,
    level,
    difficulty,
    score: correctCount,
    correctCount,
    wrongCount,
    total,
    percent,
    stars,
    durationSeconds,
    encouragement:
      typeof raw.encouragement === 'string' && raw.encouragement.trim()
        ? raw.encouragement.trim()
        : computeGameEncouragement({ percent, total }),
    details,
    attemptKey,
    ...(typeof raw.gameXpEarned === 'number' &&
    Number.isFinite(raw.gameXpEarned) &&
    raw.gameXpEarned >= 0
      ? { gameXpEarned: Math.round(raw.gameXpEarned) }
      : {}),
    completedAt:
      typeof raw.completedAt === 'string' && raw.completedAt.trim()
        ? raw.completedAt.trim()
        : '',
  };
}

/**
 * Deduplicates records by attemptKey/id so retries never double-count rewards or history.
 */
export function deduplicateGameResults(records: GameResultRecord[]): GameResultRecord[] {
  const seen = new Set<string>();
  const out: GameResultRecord[] = [];
  const sorted = [...records].sort((a, b) => b.completedAt.localeCompare(a.completedAt));
  for (const r of sorted) {
    const key = r.attemptKey || r.id;
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(r);
  }
  return out;
}

export interface StudentGameBadgeStatus extends GameBadgeDefinition {
  unlocked: boolean;
}

export interface StudentGameTrophyStatus extends GameTrophyDefinition {
  unlocked: boolean;
}

export interface StudentGameRewardsSummary {
  history: GameResultRecord[];
  totalChallenges: number;
  totalCorrect: number;
  totalWrong: number;
  totalQuestions: number;
  overallPercent: number;
  /** Sum of game-only stars. NEVER added to pedagogical XP. */
  totalStars: number;
  uniqueCategoriesCount: number;
  passedCategoriesCount: number;
  bestScoresByCombo: Record<string, GameResultRecord>;
  overallBestScore: GameResultRecord | null;
  badges: StudentGameBadgeStatus[];
  unlockedBadges: StudentGameBadgeStatus[];
  trophies: StudentGameTrophyStatus[];
  unlockedTrophies: StudentGameTrophyStatus[];
}

export function computeStudentGameRewardsSummary(
  rawRecords: GameResultRecord[]
): StudentGameRewardsSummary {
  const history = deduplicateGameResults(rawRecords);
  let totalCorrect = 0;
  let totalWrong = 0;
  let totalQuestions = 0;
  let totalStars = 0;
  let hasPerfect = false;
  let hasSpeedPerfect = false;
  let hasHardPass = false;
  let passedRoundsCount = 0;
  let perfectRoundsCount = 0;

  const uniqueCategories = new Set<string>();
  const passedCategories = new Set<string>();
  const bestScoresByCombo: Record<string, GameResultRecord> = {};
  let overallBestScore: GameResultRecord | null = null;

  for (const rec of history) {
    totalCorrect += rec.correctCount;
    totalWrong += rec.wrongCount;
    totalQuestions += rec.total;
    totalStars += rec.stars;
    uniqueCategories.add(rec.categoryId);

    if (rec.percent >= 100 && rec.total > 0) {
      hasPerfect = true;
      perfectRoundsCount += 1;
      if (rec.durationSeconds > 0 && rec.durationSeconds < 45) {
        hasSpeedPerfect = true;
      }
    }
    if (rec.percent >= 67 && rec.total > 0) {
      passedRoundsCount += 1;
      passedCategories.add(rec.categoryId);
      if (rec.difficulty === 'difficile') {
        hasHardPass = true;
      }
    }

    const comboKey = buildGameComboKey(rec.categoryId, rec.level, rec.difficulty);
    const prevBest = bestScoresByCombo[comboKey];
    if (!prevBest || compareBestGameResults(rec, prevBest) < 0) {
      bestScoresByCombo[comboKey] = rec;
    }

    if (!overallBestScore || compareBestGameResults(rec, overallBestScore) < 0) {
      overallBestScore = rec;
    }
  }

  const totalChallenges = history.length;
  const overallPercent =
    totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;

  const badgeChecks: Record<string, boolean> = {
    first_challenge: totalChallenges >= 1,
    perfect_score: hasPerfect,
    star_collector_5: totalStars >= 5,
    star_collector_15: totalStars >= 15,
    multi_explorer: uniqueCategories.size >= 3,
    speed_thinker: hasSpeedPerfect,
    persistent_player: totalChallenges >= 5,
    hard_master: hasHardPass,
  };

  const badges: StudentGameBadgeStatus[] = GAME_BADGE_DEFINITIONS.map((def) => ({
    ...def,
    unlocked: Boolean(badgeChecks[def.id]),
  }));

  const trophyChecks: Record<string, boolean> = {
    bronze: totalChallenges >= 1,
    silver: passedRoundsCount >= 3,
    gold: perfectRoundsCount >= 5,
    champion: passedCategories.size >= 3,
  };

  const trophies: StudentGameTrophyStatus[] = GAME_TROPHY_DEFINITIONS.map((def) => ({
    ...def,
    unlocked: Boolean(trophyChecks[def.id]),
  }));

  return {
    history,
    totalChallenges,
    totalCorrect,
    totalWrong,
    totalQuestions,
    overallPercent,
    totalStars,
    uniqueCategoriesCount: uniqueCategories.size,
    passedCategoriesCount: passedCategories.size,
    bestScoresByCombo,
    overallBestScore,
    badges,
    unlockedBadges: badges.filter((b) => b.unlocked),
    trophies,
    unlockedTrophies: trophies.filter((t) => t.unlocked),
  };
}

/**
 * Evaluates what a newly completed round earned compared to prior history.
 */
export function evaluateNewGameResult(
  previousRecords: GameResultRecord[],
  newRecord: GameResultRecord
): {
  isNewPersonalBest: boolean;
  previousBest: GameResultRecord | null;
  newlyUnlockedBadges: StudentGameBadgeStatus[];
  newlyUnlockedTrophies: StudentGameTrophyStatus[];
} {
  const before = computeStudentGameRewardsSummary(previousRecords);
  const comboKey = buildGameComboKey(
    newRecord.categoryId,
    newRecord.level,
    newRecord.difficulty
  );
  const previousBest = before.bestScoresByCombo[comboKey] ?? null;
  const isNewPersonalBest =
    !previousBest || compareBestGameResults(newRecord, previousBest) < 0;

  const after = computeStudentGameRewardsSummary([...previousRecords, newRecord]);
  const prevBadgeIds = new Set(before.unlockedBadges.map((b) => b.id));
  const prevTrophyIds = new Set(before.unlockedTrophies.map((t) => t.id));

  return {
    isNewPersonalBest,
    previousBest,
    newlyUnlockedBadges: after.unlockedBadges.filter((b) => !prevBadgeIds.has(b.id)),
    newlyUnlockedTrophies: after.unlockedTrophies.filter((t) => !prevTrophyIds.has(t.id)),
  };
}
