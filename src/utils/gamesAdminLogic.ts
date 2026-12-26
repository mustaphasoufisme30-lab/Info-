import type {
  CustomGameActivityRecord,
  GameResultRecord,
  NiveauClasse,
  Result,
  Student,
} from '../types';
import {
  GAME_CATEGORIES,
  GAME_LEVELS,
  type GameCategoryId,
} from './gamesSessionLogic';
import type { GameActivity, GameDifficulty } from './gamesLogic';
import {
  computeGameCategoryUnlocks,
  type GameUnlockEvaluation,
} from './gamesUnlockLogic';
import {
  computeStudentGameRewardsSummary,
  type StudentGameRewardsSummary,
} from './gamesRewardsLogic';
import { computeOfficialXpBreakdown, isRealFirebaseAuthUid } from './xpLogic';

const VALID_CATEGORY_IDS = new Set<string>(GAME_CATEGORIES.map((c) => c.id));
const VALID_LEVELS = new Set<string>(GAME_LEVELS);
const VALID_DIFFICULTIES = new Set<string>(['facile', 'moyen', 'difficile']);

export interface CustomGameActivityInput {
  id?: string;
  category: GameCategoryId;
  level: NiveauClasse;
  difficulty: GameDifficulty;
  kind: 'mcq' | 'fill_code';
  title: string;
  instruction: string;
  explanation: string;
  prompt?: string;
  codeSnippet?: string;
  options?: string[];
  correctIndex?: number;
  codeBefore?: string;
  codeAfter?: string;
  placeholder?: string;
  canonicalAnswer?: string;
  acceptedAnswers?: string[];
  inputLabel?: string;
}

export function validateCustomGameActivityInput(
  input: CustomGameActivityInput,
  options?: { updatedBy?: string; nowIso?: string }
):
  | { ok: true; record: CustomGameActivityRecord }
  | { ok: false; error: string } {
  if (!VALID_CATEGORY_IDS.has(input.category)) {
    return { ok: false, error: 'Catégorie de jeu invalide.' };
  }
  if (!VALID_LEVELS.has(input.level)) {
    return { ok: false, error: 'Niveau invalide (1APIC, 2APIC ou 3APIC requis).' };
  }
  if (!VALID_DIFFICULTIES.has(input.difficulty)) {
    return { ok: false, error: 'Difficulté invalide (facile, moyen ou difficile).' };
  }
  if (input.kind !== 'mcq' && input.kind !== 'fill_code') {
    return { ok: false, error: 'Type d’activité non pris en charge.' };
  }

  const title = input.title.trim();
  const instruction = input.instruction.trim();
  const explanation = input.explanation.trim();

  if (title.length < 3 || title.length > 120) {
    return { ok: false, error: 'Le titre doit contenir entre 3 et 120 caractères.' };
  }
  if (instruction.length < 5 || instruction.length > 300) {
    return { ok: false, error: 'La consigne doit contenir entre 5 et 300 caractères.' };
  }
  if (explanation.length < 5 || explanation.length > 500) {
    return {
      ok: false,
      error: 'L’explication pédagogique doit contenir entre 5 et 500 caractères.',
    };
  }

  const cleanId =
    input.id && /^[a-zA-Z0-9_-]{3,80}$/.test(input.id.trim())
      ? input.id.trim()
      : `custom_${input.category}_${input.level.toLowerCase()}_${Date.now()}`;
  const updatedAt = options?.nowIso ?? new Date().toISOString();

  if (input.kind === 'mcq') {
    const prompt = (input.prompt ?? '').trim();
    const cleanedOptions = (input.options ?? []).map((o) => o.trim()).filter(Boolean);
    const correctIndex = Number(input.correctIndex ?? 0);

    if (prompt.length < 5 || prompt.length > 400) {
      return { ok: false, error: 'La question doit contenir entre 5 et 400 caractères.' };
    }
    if (cleanedOptions.length < 2 || cleanedOptions.length > 6) {
      return { ok: false, error: 'Ajoute entre 2 et 6 propositions de réponse.' };
    }
    if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex >= cleanedOptions.length) {
      return { ok: false, error: 'L’index de la bonne réponse est invalide.' };
    }

    return {
      ok: true,
      record: {
        id: cleanId,
        category: input.category,
        level: input.level,
        difficulty: input.difficulty,
        kind: 'mcq',
        title,
        instruction,
        explanation,
        prompt,
        codeSnippet: input.codeSnippet?.trim() || undefined,
        options: cleanedOptions,
        correctIndex,
        updatedAt,
        updatedBy: options?.updatedBy,
      },
    };
  }

  // fill_code
  const canonicalAnswer = (input.canonicalAnswer ?? '').trim();
  if (!canonicalAnswer) {
    return { ok: false, error: 'Indique la réponse exacte attendue.' };
  }
  const extraAccepted = (input.acceptedAnswers ?? [])
    .map((a) => a.trim())
    .filter(Boolean);
  const uniqueAccepted = Array.from(new Set([canonicalAnswer, ...extraAccepted]));

  return {
    ok: true,
    record: {
      id: cleanId,
      category: input.category,
      level: input.level,
      difficulty: input.difficulty,
      kind: 'fill_code',
      title,
      instruction,
      explanation,
      codeBefore: input.codeBefore ?? '',
      codeAfter: input.codeAfter ?? '',
      placeholder: (input.placeholder ?? 'Ta réponse').trim() || 'Ta réponse',
      canonicalAnswer,
      acceptedAnswers: uniqueAccepted,
      inputLabel: (input.inputLabel ?? 'Complète la réponse').trim() || 'Complète la réponse',
      updatedAt,
      updatedBy: options?.updatedBy,
    },
  };
}

export function sanitizeCustomGameActivityRecord(
  id: string,
  data: Record<string, unknown>
): CustomGameActivityRecord | null {
  const category = String(data.category ?? '');
  const level = String(data.level ?? '');
  const difficulty = String(data.difficulty ?? '');
  const kind = String(data.kind ?? '');
  if (!VALID_CATEGORY_IDS.has(category)) return null;
  if (!VALID_LEVELS.has(level)) return null;
  if (!VALID_DIFFICULTIES.has(difficulty)) return null;
  if (kind !== 'mcq' && kind !== 'fill_code') return null;

  const title = typeof data.title === 'string' ? data.title.trim() : '';
  const instruction = typeof data.instruction === 'string' ? data.instruction.trim() : '';
  const explanation = typeof data.explanation === 'string' ? data.explanation.trim() : '';
  if (!title || !instruction || !explanation) return null;

  if (kind === 'mcq') {
    const prompt = typeof data.prompt === 'string' ? data.prompt.trim() : '';
    const options = Array.isArray(data.options)
      ? data.options.map((v) => String(v ?? '').trim()).filter(Boolean)
      : [];
    const correctIndex = Number(data.correctIndex ?? 0);
    if (!prompt || options.length < 2) return null;
    const safeIdx =
      Number.isInteger(correctIndex) && correctIndex >= 0 && correctIndex < options.length
        ? correctIndex
        : 0;
    return {
      id,
      category: category as GameCategoryId,
      level: level as NiveauClasse,
      difficulty: difficulty as GameDifficulty,
      kind: 'mcq',
      title,
      instruction,
      explanation,
      prompt,
      codeSnippet:
        typeof data.codeSnippet === 'string' && data.codeSnippet.trim()
          ? data.codeSnippet.trim()
          : undefined,
      options,
      correctIndex: safeIdx,
      updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : '',
      updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
    };
  }

  const canonicalAnswer =
    typeof data.canonicalAnswer === 'string' ? data.canonicalAnswer.trim() : '';
  if (!canonicalAnswer) return null;
  const acceptedAnswers = Array.isArray(data.acceptedAnswers)
    ? data.acceptedAnswers.map((v) => String(v ?? '').trim()).filter(Boolean)
    : [];

  return {
    id,
    category: category as GameCategoryId,
    level: level as NiveauClasse,
    difficulty: difficulty as GameDifficulty,
    kind: 'fill_code',
    title,
    instruction,
    explanation,
    codeBefore: typeof data.codeBefore === 'string' ? data.codeBefore : '',
    codeAfter: typeof data.codeAfter === 'string' ? data.codeAfter : '',
    placeholder: typeof data.placeholder === 'string' ? data.placeholder : 'Ta réponse',
    canonicalAnswer,
    acceptedAnswers: Array.from(new Set([canonicalAnswer, ...acceptedAnswers])),
    inputLabel:
      typeof data.inputLabel === 'string' && data.inputLabel.trim()
        ? data.inputLabel.trim()
        : 'Complète la réponse',
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : '',
    updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
  };
}

export function customActivityToGameActivity(record: CustomGameActivityRecord): GameActivity {
  if (record.kind === 'mcq') {
    return {
      id: record.id,
      category: record.category,
      level: record.level,
      difficulty: record.difficulty,
      kind: 'mcq',
      title: record.title,
      instruction: record.instruction,
      explanation: record.explanation,
      prompt: record.prompt ?? record.instruction,
      codeSnippet: record.codeSnippet,
      options: record.options ?? [],
      correctIndex: record.correctIndex ?? 0,
    };
  }

  const canonical = record.canonicalAnswer ?? '';
  return {
    id: record.id,
    category: record.category,
    level: record.level,
    difficulty: record.difficulty,
    kind: 'fill_code',
    title: record.title,
    instruction: record.instruction,
    explanation: record.explanation,
    codeBefore: record.codeBefore ?? '',
    codeAfter: record.codeAfter ?? '',
    placeholder: record.placeholder ?? 'Ta réponse',
    canonicalAnswer: canonical,
    acceptedAnswers:
      record.acceptedAnswers && record.acceptedAnswers.length > 0
        ? record.acceptedAnswers
        : [canonical],
    inputLabel: record.inputLabel ?? 'Complète la réponse',
  };
}

/**
 * Merges teacher custom activities with built-in catalog without mutating the catalog.
 * Custom activities take precedence so teacher additions/edits appear first in matching rounds.
 */
export function mergeGameActivitiesWithCustom(
  builtInActivities: GameActivity[],
  customRecords: CustomGameActivityRecord[] | undefined
): GameActivity[] {
  if (!customRecords || customRecords.length === 0) return builtInActivities;
  const customActivities = customRecords.map(customActivityToGameActivity);
  const overrideIds = new Set(customActivities.map((a) => a.id));
  return [...customActivities, ...builtInActivities.filter((a) => !overrideIds.has(a.id))];
}

export interface StudentGamesAdminRow {
  student: Student;
  officialXp: number;
  unlockState: GameUnlockEvaluation;
  gameRecords: GameResultRecord[];
  rewardsSummary: StudentGameRewardsSummary;
  bestPercentOverall: number | null;
}

export function buildStudentGamesAdminOverview(params: {
  students: Student[];
  results: Result[];
  gameResults: GameResultRecord[];
  thresholds?: Record<string, number>;
  search?: string;
  levelFilter?: 'Toutes' | NiveauClasse;
}): StudentGamesAdminRow[] {
  const query = (params.search ?? '').trim().toLowerCase();
  const levelFilter = params.levelFilter ?? 'Toutes';

  return params.students
    .filter((s) => {
      if (levelFilter !== 'Toutes' && s.classe !== levelFilter) return false;
      if (!query) return true;
      const haystack = [
        s.prenom,
        s.nom,
        s.prenomArabe ?? '',
        s.nomArabe ?? '',
        s.codeEleve ?? '',
        s.classe,
        s.groupe,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    })
    .map((student) => {
      const xpBreakdown = computeOfficialXpBreakdown({
        studentId: student.id,
        results: params.results,
        xpActivities: student.xpActivities,
      });
      const unlockState = computeGameCategoryUnlocks({
        officialXp: xpBreakdown.totalXp,
        thresholds: params.thresholds,
        persistedUnlockedIds: student.unlockedGameCategories,
      });
      const realUid = isRealFirebaseAuthUid(student.firebaseUid, student.id)
        ? student.firebaseUid
        : null;
      const gameRecords = params.gameResults
        .filter(
          (r) =>
            r.studentId === student.id ||
            Boolean(realUid && r.studentUid && r.studentUid === realUid)
        )
        .sort((a, b) => b.completedAt.localeCompare(a.completedAt));
      const rewardsSummary = computeStudentGameRewardsSummary(gameRecords);
      const bestPercentOverall =
        gameRecords.length > 0
          ? Math.max(...gameRecords.map((r) => r.percent))
          : null;

      return {
        student,
        officialXp: xpBreakdown.totalXp,
        unlockState,
        gameRecords,
        rewardsSummary,
        bestPercentOverall,
      };
    })
    .sort((a, b) => {
      if (b.rewardsSummary.totalChallenges !== a.rewardsSummary.totalChallenges) {
        return b.rewardsSummary.totalChallenges - a.rewardsSummary.totalChallenges;
      }
      return `${a.student.nom} ${a.student.prenom}`.localeCompare(
        `${b.student.nom} ${b.student.prenom}`,
        'fr'
      );
    });
}

export const DELETE_HISTORY_CONFIRM_WORD = 'SUPPRIMER';
export const DELETE_HISTORY_CONFIRM_MESSAGE =
  "Tu es sûr ? Cette action est irréversible. L'historique des défis joués sera supprimé, mais les XP officiels et les notes ne seront PAS touchés.";

export function isDeleteHistoryConfirmationValid(input: string): boolean {
  return String(input ?? '').trim() === DELETE_HISTORY_CONFIRM_WORD;
}

export const STUDENTS_PER_GAMES_PAGE = 5;

export function paginateGamesList<T>(
  items: T[],
  requestedPage: number,
  pageSize: number = STUDENTS_PER_GAMES_PAGE
): {
  pageItems: T[];
  currentPage: number;
  totalPages: number;
  totalItems: number;
} {
  const safePageSize = Math.max(1, Math.floor(pageSize));
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const numericPage = Number.isFinite(requestedPage) ? Math.floor(requestedPage) : 1;
  const currentPage = Math.min(totalPages, Math.max(1, numericPage));
  const start = (currentPage - 1) * safePageSize;
  return {
    pageItems: items.slice(start, start + safePageSize),
    currentPage,
    totalPages,
    totalItems,
  };
}
