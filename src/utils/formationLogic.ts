import type { FormationTrack } from '../types';

export interface FormationQuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface WordStepItem {
  title: string;
  detail: string;
}

export interface WordExercise {
  title: string;
  instructions: string[];
  expectedResult: string;
  solutionSteps: string[];
}

export interface WordLesson {
  id: string;
  number: number;
  chapterId: string;
  chapterTitle: string;
  title: string;
  durationMin: number;
  summary: string;
  objectives: string[];
  explanation: string[];
  ribbonTab: 'Fichier' | 'Accueil' | 'Insertion' | 'Mise en page' | 'Révision';
  activeRibbonControls: string[];
  shortcut?: string;
  steps: WordStepItem[];
  tip: string;
  mistakeToAvoid: string;
  exercise: WordExercise;
  visualResultTitle: string;
  visualResultLines: string[];
  quiz: FormationQuizQuestion[];
}

export interface WordChapterMeta {
  id: string;
  number: number;
  title: string;
  description: string;
}

export interface ExcelTableExample {
  title: string;
  headers: string[];
  rows: (string | number)[][];
  highlightCell?: { row: number; col: number };
  activeCellRef: string;
  formulaBarText: string;
  expectedCellOutput: string;
}

export interface ExcelCorrectedExercise {
  title: string;
  scenario: string;
  question: string;
  expectedFormula: string;
  expectedOutput: string;
  explanation: string;
}

export interface ExcelChapter {
  id: string;
  number: number;
  title: string;
  durationMin: number;
  topics: string[];
  intro: string;
  objectives: string[];
  explanation: string[];
  versionNote: string;
  syntaxTitle: string;
  syntaxFormula: string;
  syntaxArgs: { name: string; description: string }[];
  exampleTable: ExcelTableExample;
  steps: WordStepItem[];
  expectedResult: string;
  tip: string;
  mistakeToAvoid: string;
  correctedExercises: ExcelCorrectedExercise[];
  quiz: FormationQuizQuestion[];
}

export interface FormationTrackProgress {
  started: boolean;
  completedIds: string[];
  lastVisitedId?: string;
  quizAnswers: Record<string, number>;
}

export type FormationProgressMap = Record<FormationTrack, FormationTrackProgress>;

export const FORMATION_ROUTES: Record<FormationTrack, string> = {
  word: '/formation/word',
  excel: '/formation/excel',
};

export function parseFormationRoute(pathname: string): FormationTrack | null {
  const clean = (pathname || '/').replace(/\/+$/, '').toLowerCase();
  if (clean === '/formation/word' || clean.startsWith('/formation/word/')) {
    return 'word';
  }
  if (clean === '/formation/excel' || clean.startsWith('/formation/excel/')) {
    return 'excel';
  }
  return null;
}

export function getFormationPath(track: FormationTrack): string {
  return FORMATION_ROUTES[track];
}

export function getFormationStorageKey(userKey: string): string {
  const safe = (userKey || 'guest').trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  return `informatique_formation_progress_${safe || 'guest'}`;
}

export function createEmptyTrackProgress(): FormationTrackProgress {
  return {
    started: false,
    completedIds: [],
    lastVisitedId: undefined,
    quizAnswers: {},
  };
}

export function createEmptyFormationProgress(): FormationProgressMap {
  return {
    word: createEmptyTrackProgress(),
    excel: createEmptyTrackProgress(),
  };
}

export function loadFormationProgress(
  userKey: string,
  storage?: Pick<Storage, 'getItem'> | null
): FormationProgressMap {
  const empty = createEmptyFormationProgress();
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    const raw = store?.getItem(getFormationStorageKey(userKey));
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<FormationProgressMap>;
    return {
      word: {
        started: Boolean(parsed.word?.started),
        completedIds: Array.isArray(parsed.word?.completedIds)
          ? parsed.word!.completedIds.map(String)
          : [],
        lastVisitedId:
          typeof parsed.word?.lastVisitedId === 'string'
            ? parsed.word.lastVisitedId
            : undefined,
        quizAnswers:
          parsed.word?.quizAnswers && typeof parsed.word.quizAnswers === 'object'
            ? parsed.word.quizAnswers
            : {},
      },
      excel: {
        started: Boolean(parsed.excel?.started),
        completedIds: Array.isArray(parsed.excel?.completedIds)
          ? parsed.excel!.completedIds.map(String)
          : [],
        lastVisitedId:
          typeof parsed.excel?.lastVisitedId === 'string'
            ? parsed.excel.lastVisitedId
            : undefined,
        quizAnswers:
          parsed.excel?.quizAnswers && typeof parsed.excel.quizAnswers === 'object'
            ? parsed.excel.quizAnswers
            : {},
      },
    };
  } catch {
    return empty;
  }
}

export function saveFormationProgress(
  userKey: string,
  progress: FormationProgressMap,
  storage?: Pick<Storage, 'setItem'> | null
): void {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    store?.setItem(getFormationStorageKey(userKey), JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}

export function toggleFormationCompleted(
  current: FormationTrackProgress,
  itemId: string
): FormationTrackProgress {
  const exists = current.completedIds.includes(itemId);
  const completedIds = exists
    ? current.completedIds.filter((id) => id !== itemId)
    : [...current.completedIds, itemId];
  return {
    ...current,
    started: true,
    completedIds,
  };
}

export function markFormationItemCompleted(
  current: FormationTrackProgress,
  itemId: string
): FormationTrackProgress {
  if (current.completedIds.includes(itemId) && current.started) {
    return current;
  }
  return {
    ...current,
    started: true,
    completedIds: current.completedIds.includes(itemId)
      ? current.completedIds
      : [...current.completedIds, itemId],
  };
}

export function computeTrackStats(
  itemIds: string[],
  progress: FormationTrackProgress
): {
  total: number;
  completedCount: number;
  remainingCount: number;
  percent: number;
  ctaMode: 'start' | 'continue' | 'review';
} {
  const total = itemIds.length;
  if (total === 0) {
    return {
      total: 0,
      completedCount: 0,
      remainingCount: 0,
      percent: 0,
      ctaMode: 'start',
    };
  }
  const validSet = new Set(itemIds);
  const completedCount = progress.completedIds.filter((id) => validSet.has(id)).length;
  const remainingCount = Math.max(0, total - completedCount);
  const percent = Math.round((completedCount / total) * 100);
  const ctaMode =
    completedCount >= total
      ? 'review'
      : progress.started || completedCount > 0 || Boolean(progress.lastVisitedId)
        ? 'continue'
        : 'start';
  return {
    total,
    completedCount,
    remainingCount,
    percent,
    ctaMode,
  };
}

export function resolveResumeLessonId(
  itemIds: string[],
  progress: FormationTrackProgress
): string {
  if (itemIds.length === 0) return '';
  if (
    progress.lastVisitedId &&
    itemIds.includes(progress.lastVisitedId) &&
    !progress.completedIds.includes(progress.lastVisitedId)
  ) {
    return progress.lastVisitedId;
  }
  const firstUncompleted = itemIds.find((id) => !progress.completedIds.includes(id));
  if (firstUncompleted) return firstUncompleted;
  if (progress.lastVisitedId && itemIds.includes(progress.lastVisitedId)) {
    return progress.lastVisitedId;
  }
  return itemIds[0];
}

export function computeChapterProgress(
  chapterItemIds: string[],
  completedIds: string[]
): { completed: number; total: number; percent: number } {
  const total = chapterItemIds.length;
  if (total === 0) return { completed: 0, total: 0, percent: 0 };
  const completed = chapterItemIds.filter((id) => completedIds.includes(id)).length;
  return {
    completed,
    total,
    percent: Math.round((completed / total) * 100),
  };
}

export function evaluateQuizSet(
  questions: FormationQuizQuestion[],
  answers: Record<string, number>
): { answeredCount: number; correctCount: number; total: number; percent: number } {
  const total = questions.length;
  let answeredCount = 0;
  let correctCount = 0;
  for (const q of questions) {
    const selected = answers[q.id];
    if (typeof selected === 'number') {
      answeredCount += 1;
      if (selected === q.correctIndex) {
        correctCount += 1;
      }
    }
  }
  return {
    answeredCount,
    correctCount,
    total,
    percent: total > 0 ? Math.round((correctCount / total) * 100) : 0,
  };
}
