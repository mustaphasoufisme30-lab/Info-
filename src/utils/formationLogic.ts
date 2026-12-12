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

export interface WebCorrectedExercise {
  title: string;
  instructions: string;
  starterCode: string;
  solutionCode: string;
  expectedResult: string;
}

export interface WebChapter {
  id: string;
  number: number;
  title: string;
  durationMin: number;
  topics: string[];
  summary: string;
  explanation: string[];
  codeExample: string;
  previewSummary: string;
  illustrationTitle: string;
  illustrationElements: { tag: string; role: string }[];
  expectedResult: string;
  tip: string;
  mistakeToAvoid: string;
  correctedExercises: WebCorrectedExercise[];
  quiz: FormationQuizQuestion[];
}

export type HtmlPracticeLevel = 'debutant' | 'intermediaire' | 'avance';

export interface HtmlPracticeExercise {
  id: string;
  number: number;
  level: HtmlPracticeLevel;
  title: string;
  durationMin: number;
  description: string;
  instructions: string[];
  starterCode: string;
  expectedVisualNote: string;
  solutionCode: string;
  explanation: string;
  rules: import('./htmlLabEngine').HtmlValidationRule[];
}

export interface HtmlChallenge {
  id: string;
  number: number;
  difficulty: 'Facile' | 'Intermédiaire' | 'Avancé';
  title: string;
  durationMin: number;
  objectives: string[];
  description: string;
  starterCode: string;
  visualModelTitle?: string;
  visualModelItems?: string[];
  solutionCode: string;
  explanation: string;
  rules: import('./htmlLabEngine').HtmlValidationRule[];
}

export interface PythonLineExplanation {
  codeLine: string;
  meaning: string;
}

export interface PythonCorrectedExercise {
  title: string;
  instructions: string;
  starterCode: string;
  solutionCode: string;
  expectedOutput: string;
  explanation: string;
}

export interface PythonIllustrationItem {
  symbol: string;
  role: string;
}

export interface PythonChapter {
  id: string;
  number: number;
  title: string;
  durationMin: number;
  topics: string[];
  objectives: string[];
  summary: string;
  explanation: string[];
  codeExample: string;
  lineByLine: PythonLineExplanation[];
  expectedOutput: string;
  illustrationTitle: string;
  illustrationItems: PythonIllustrationItem[];
  tip: string;
  mistakeToAvoid: string;
  correctedExercises: PythonCorrectedExercise[];
  quiz: FormationQuizQuestion[];
}

export type PythonPracticeLevel = 'debutant' | 'intermediaire' | 'avance';

export interface PythonBehavioralTestCase {
  id: string;
  label: string;
  hint: string;
  stdinLines?: string[];
  /** Optional Python harness code appended after student code (runs inside sandboxed Pyodide worker). Must print __PASS__ or raise AssertionError. */
  assertionScript: string;
}

export interface PythonPracticeExercise {
  id: string;
  number: number;
  level: PythonPracticeLevel;
  title: string;
  durationMin: number;
  description: string;
  instructions: string[];
  starterCode: string;
  expectedOutputExample: string;
  solutionCode: string;
  explanation: string;
  tests: PythonBehavioralTestCase[];
}

export interface PythonChallenge {
  id: string;
  number: number;
  difficulty: 'Facile' | 'Intermédiaire' | 'Avancé';
  title: string;
  durationMin: number;
  objectives: string[];
  description: string;
  starterCode: string;
  expectedOutputExample: string;
  solutionCode: string;
  explanation: string;
  tests: PythonBehavioralTestCase[];
}

export interface PythonPresetExample {
  id: string;
  number: number;
  title: string;
  description: string;
  code: string;
  expectedOutput: string;
}

export interface WebLabScoreEntry {
  passed: boolean;
  score: number;
  maxScore: number;
  updatedAt: string;
  lastCode?: string;
}

export interface WebLabProgress {
  exercises: Record<string, WebLabScoreEntry>;
  challenges: Record<string, WebLabScoreEntry>;
  activeSimulatorCode?: string;
}

export interface PythonLabProgress {
  exercises: Record<string, WebLabScoreEntry>;
  challenges: Record<string, WebLabScoreEntry>;
  activeSimulatorCode?: string;
}

export interface FormationTrackProgress {
  started: boolean;
  completedIds: string[];
  lastVisitedId?: string;
  quizAnswers: Record<string, number>;
}

export interface FormationProgressMap {
  word: FormationTrackProgress;
  excel: FormationTrackProgress;
  web: FormationTrackProgress;
  webLab: WebLabProgress;
  python: FormationTrackProgress;
  pythonLab: PythonLabProgress;
}

export const FORMATION_ROUTES: Record<FormationTrack, string> = {
  word: '/formation/word',
  excel: '/formation/excel',
  web: '/formation/web',
  python: '/formation/python',
};

export function parseFormationRoute(pathname: string): FormationTrack | null {
  const clean = (pathname || '/').replace(/\/+$/, '').toLowerCase();
  if (clean === '/formation/word' || clean.startsWith('/formation/word/')) {
    return 'word';
  }
  if (clean === '/formation/excel' || clean.startsWith('/formation/excel/')) {
    return 'excel';
  }
  if (
    clean === '/formation/web' ||
    clean.startsWith('/formation/web/') ||
    clean === '/formation/html' ||
    clean.startsWith('/formation/html/')
  ) {
    return 'web';
  }
  if (
    clean === '/formation/python' ||
    clean.startsWith('/formation/python/') ||
    clean === '/formation/py' ||
    clean.startsWith('/formation/py/')
  ) {
    return 'python';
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

export function createEmptyWebLabProgress(): WebLabProgress {
  return {
    exercises: {},
    challenges: {},
    activeSimulatorCode: undefined,
  };
}

export function createEmptyPythonLabProgress(): PythonLabProgress {
  return {
    exercises: {},
    challenges: {},
    activeSimulatorCode: undefined,
  };
}

export function createEmptyFormationProgress(): FormationProgressMap {
  return {
    word: createEmptyTrackProgress(),
    excel: createEmptyTrackProgress(),
    web: createEmptyTrackProgress(),
    webLab: createEmptyWebLabProgress(),
    python: createEmptyTrackProgress(),
    pythonLab: createEmptyPythonLabProgress(),
  };
}

function normalizeTrackProgress(raw: unknown): FormationTrackProgress {
  if (!raw || typeof raw !== 'object') {
    return createEmptyTrackProgress();
  }
  const parsed = raw as Partial<FormationTrackProgress>;
  const quizAnswers: Record<string, number> = {};
  if (parsed.quizAnswers && typeof parsed.quizAnswers === 'object') {
    for (const [k, v] of Object.entries(parsed.quizAnswers)) {
      if (typeof v === 'number' && Number.isFinite(v)) {
        quizAnswers[k] = v;
      }
    }
  }
  return {
    started: Boolean(parsed.started),
    completedIds: Array.isArray(parsed.completedIds)
      ? Array.from(new Set(parsed.completedIds.map(String)))
      : [],
    lastVisitedId:
      typeof parsed.lastVisitedId === 'string' && parsed.lastVisitedId.trim()
        ? parsed.lastVisitedId
        : undefined,
    quizAnswers,
  };
}

function normalizeWebLabEntries(raw: unknown): Record<string, WebLabScoreEntry> {
  const result: Record<string, WebLabScoreEntry> = {};
  if (!raw || typeof raw !== 'object') return result;
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!val || typeof val !== 'object') continue;
    const item = val as Partial<WebLabScoreEntry>;
    result[key] = {
      passed: Boolean(item.passed),
      score: typeof item.score === 'number' && Number.isFinite(item.score) ? item.score : 0,
      maxScore:
        typeof item.maxScore === 'number' && Number.isFinite(item.maxScore) && item.maxScore > 0
          ? item.maxScore
          : 20,
      updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : '',
      lastCode: typeof item.lastCode === 'string' ? item.lastCode : undefined,
    };
  }
  return result;
}

export function normalizeFormationProgressMap(raw: unknown): FormationProgressMap {
  if (!raw || typeof raw !== 'object') {
    return createEmptyFormationProgress();
  }
  const parsed = raw as Partial<FormationProgressMap>;
  const rawWebLab =
    parsed.webLab && typeof parsed.webLab === 'object'
      ? (parsed.webLab as Partial<WebLabProgress>)
      : {};
  const rawPythonLab =
    parsed.pythonLab && typeof parsed.pythonLab === 'object'
      ? (parsed.pythonLab as Partial<PythonLabProgress>)
      : {};

  return {
    word: normalizeTrackProgress(parsed.word),
    excel: normalizeTrackProgress(parsed.excel),
    web: normalizeTrackProgress(parsed.web),
    webLab: {
      exercises: normalizeWebLabEntries(rawWebLab.exercises),
      challenges: normalizeWebLabEntries(rawWebLab.challenges),
      activeSimulatorCode:
        typeof rawWebLab.activeSimulatorCode === 'string'
          ? rawWebLab.activeSimulatorCode
          : undefined,
    },
    python: normalizeTrackProgress(parsed.python),
    pythonLab: {
      exercises: normalizeWebLabEntries(rawPythonLab.exercises),
      challenges: normalizeWebLabEntries(rawPythonLab.challenges),
      activeSimulatorCode:
        typeof rawPythonLab.activeSimulatorCode === 'string'
          ? rawPythonLab.activeSimulatorCode
          : undefined,
    },
  };
}

function mergeTrackProgress(
  localTrack: FormationTrackProgress,
  remoteTrack: FormationTrackProgress
): FormationTrackProgress {
  return {
    started: localTrack.started || remoteTrack.started,
    completedIds: Array.from(new Set([...remoteTrack.completedIds, ...localTrack.completedIds])),
    lastVisitedId: localTrack.lastVisitedId ?? remoteTrack.lastVisitedId,
    quizAnswers: {
      ...remoteTrack.quizAnswers,
      ...localTrack.quizAnswers,
    },
  };
}

function mergeWebLabEntries(
  localEntries: Record<string, WebLabScoreEntry>,
  remoteEntries: Record<string, WebLabScoreEntry>
): Record<string, WebLabScoreEntry> {
  const keys = new Set([...Object.keys(remoteEntries), ...Object.keys(localEntries)]);
  const merged: Record<string, WebLabScoreEntry> = {};
  for (const key of keys) {
    const a = remoteEntries[key];
    const b = localEntries[key];
    if (!a && b) {
      merged[key] = b;
    } else if (a && !b) {
      merged[key] = a;
    } else if (a && b) {
      merged[key] = {
        passed: a.passed || b.passed,
        score: Math.max(a.score, b.score),
        maxScore: Math.max(a.maxScore, b.maxScore),
        updatedAt: (b.updatedAt || '') >= (a.updatedAt || '') ? b.updatedAt : a.updatedAt,
        lastCode:
          (b.updatedAt || '') >= (a.updatedAt || '')
            ? (b.lastCode ?? a.lastCode)
            : (a.lastCode ?? b.lastCode),
      };
    }
  }
  return merged;
}

export function mergeFormationProgress(
  localProgress: FormationProgressMap,
  remoteRaw: unknown
): FormationProgressMap {
  const remote = normalizeFormationProgressMap(remoteRaw);
  return {
    word: mergeTrackProgress(localProgress.word, remote.word),
    excel: mergeTrackProgress(localProgress.excel, remote.excel),
    web: mergeTrackProgress(localProgress.web, remote.web),
    webLab: {
      exercises: mergeWebLabEntries(localProgress.webLab.exercises, remote.webLab.exercises),
      challenges: mergeWebLabEntries(localProgress.webLab.challenges, remote.webLab.challenges),
      activeSimulatorCode:
        localProgress.webLab.activeSimulatorCode ?? remote.webLab.activeSimulatorCode,
    },
    python: mergeTrackProgress(localProgress.python, remote.python),
    pythonLab: {
      exercises: mergeWebLabEntries(
        localProgress.pythonLab.exercises,
        remote.pythonLab.exercises
      ),
      challenges: mergeWebLabEntries(
        localProgress.pythonLab.challenges,
        remote.pythonLab.challenges
      ),
      activeSimulatorCode:
        localProgress.pythonLab.activeSimulatorCode ?? remote.pythonLab.activeSimulatorCode,
    },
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
    return normalizeFormationProgressMap(JSON.parse(raw));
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

export function computeOverallPythonSummary(
  track: FormationTrackProgress,
  pythonLab: PythonLabProgress,
  chapterIds: string[],
  exerciseIds: string[],
  challengeIds: string[]
): {
  completedChapters: number;
  totalChapters: number;
  passedExercises: number;
  totalExercises: number;
  passedChallenges: number;
  totalChallenges: number;
  quizAnswersCount: number;
  overallPercent: number;
} {
  const chapterSet = new Set(chapterIds);
  const completedChapters = track.completedIds.filter((id) => chapterSet.has(id)).length;
  const passedExercises = exerciseIds.filter((id) => Boolean(pythonLab.exercises[id]?.passed)).length;
  const passedChallenges = challengeIds.filter(
    (id) => Boolean(pythonLab.challenges[id]?.passed)
  ).length;
  const totalItems = chapterIds.length + exerciseIds.length + challengeIds.length;
  const doneItems = completedChapters + passedExercises + passedChallenges;
  return {
    completedChapters,
    totalChapters: chapterIds.length,
    passedExercises,
    totalExercises: exerciseIds.length,
    passedChallenges,
    totalChallenges: challengeIds.length,
    quizAnswersCount: Object.keys(track.quizAnswers).length,
    overallPercent: totalItems > 0 ? Math.round((doneItems / totalItems) * 100) : 0,
  };
}
