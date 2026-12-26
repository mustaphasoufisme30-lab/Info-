import test from 'node:test';
import assert from 'node:assert/strict';
import type { GameResultRecord, Result, Student } from '../types';
import { ALL_GAME_ACTIVITIES } from './gamesCatalog';
import { buildGameRound } from './gamesLogic';
import {
  DELETE_HISTORY_CONFIRM_MESSAGE,
  DELETE_HISTORY_CONFIRM_WORD,
  STUDENTS_PER_GAMES_PAGE,
  buildStudentGamesAdminOverview,
  isDeleteHistoryConfirmationValid,
  mergeGameActivitiesWithCustom,
  paginateGamesList,
  validateCustomGameActivityInput,
} from './gamesAdminLogic';

const sampleStudents: Student[] = [
  {
    id: 'stu_a',
    firebaseUid: 'realFirebaseUid_student_a_123456',
    nom: 'El Amrani',
    prenom: 'Salma',
    classe: '1APIC',
    groupe: 'Groupe A',
    codeEleve: 'EL-1001',
    avatar: 'fille',
    points: 999, // Stale field ignored by computeOfficialXpBreakdown
    badges: [],
    derniereActivite: '2026-01-01T00:00:00.000Z',
    xpActivities: {
      'atelier:at1': {
        key: 'atelier:at1',
        type: 'atelier',
        title: 'Mon projet',
        xp: 100,
        sourceId: 'at1',
        awardedAt: '2026-01-01T00:00:00.000Z',
        awardedBy: 'prof',
      },
    },
  },
  {
    id: 'stu_b',
    nom: 'Bennani',
    prenom: 'Youssef',
    classe: '3APIC',
    groupe: 'Groupe B',
    codeEleve: 'BE-3002',
    avatar: 'garcon',
    points: 20,
    badges: [],
    derniereActivite: '2026-01-01T00:00:00.000Z',
  },
];

const sampleResults: Result[] = [
  {
    id: 'res_1',
    studentId: 'stu_a',
    lessonId: 'l1',
    type: 'evaluation',
    score: 20,
    date: '2026-01-02T00:00:00.000Z',
  },
  {
    id: 'res_2',
    studentId: 'stu_b',
    lessonId: 'l2',
    type: 'exercice',
    score: 15,
    date: '2026-01-02T00:00:00.000Z',
  },
];

const sampleGameResults: GameResultRecord[] = [
  {
    id: 'game_1',
    studentId: 'stu_a',
    studentUid: 'realFirebaseUid_student_a_123456',
    categoryId: 'culture',
    level: '1APIC',
    difficulty: 'facile',
    score: 3,
    correctCount: 3,
    wrongCount: 0,
    total: 3,
    percent: 100,
    stars: 3,
    durationSeconds: 42,
    encouragement: 'Parfait',
    details: [],
    attemptKey: 'attempt_1',
    completedAt: '2026-01-03T10:00:00.000Z',
  },
];

test('admin overview computes official XP, sequential unlocks, and isolated game stats', () => {
  const rows = buildStudentGamesAdminOverview({
    students: sampleStudents,
    results: sampleResults,
    gameResults: sampleGameResults,
  });

  assert.equal(rows.length, 2);
  const salma = rows.find((r) => r.student.id === 'stu_a')!;
  const youssef = rows.find((r) => r.student.id === 'stu_b')!;

  // Salma official XP = 100 (atelier) + 20 (eval) = 120 XP (NOT stale 999)
  assert.equal(salma.officialXp, 120);
  // Sequential rule: 40 (culture) and 100 (html_css) unlocked; scratch (160) locked
  assert.deepEqual(salma.unlockState.unlockedIds, ['culture', 'html_css']);
  assert.equal(salma.rewardsSummary.totalChallenges, 1);
  assert.equal(salma.rewardsSummary.totalStars, 3);
  assert.equal(salma.bestPercentOverall, 100);

  // Youssef official XP = 15 XP -> 0 unlocked
  assert.equal(youssef.officialXp, 15);
  assert.equal(youssef.unlockState.unlockedCount, 0);
  assert.equal(youssef.bestPercentOverall, null);
});

test('admin overview filters by search query and level', () => {
  const bySearch = buildStudentGamesAdminOverview({
    students: sampleStudents,
    results: sampleResults,
    gameResults: sampleGameResults,
    search: 'BE-3002',
  });
  assert.equal(bySearch.length, 1);
  assert.equal(bySearch[0].student.id, 'stu_b');

  const byLevel = buildStudentGamesAdminOverview({
    students: sampleStudents,
    results: sampleResults,
    gameResults: sampleGameResults,
    levelFilter: '1APIC',
  });
  assert.equal(byLevel.length, 1);
  assert.equal(byLevel[0].student.id, 'stu_a');
});

test('resetting isolated game results NEVER modifies official pedagogical XP or unlocks', () => {
  const before = buildStudentGamesAdminOverview({
    students: sampleStudents,
    results: sampleResults,
    gameResults: sampleGameResults,
  }).find((r) => r.student.id === 'stu_a')!;

  const after = buildStudentGamesAdminOverview({
    students: sampleStudents,
    results: sampleResults,
    gameResults: [], // Simulated game_results reset
  }).find((r) => r.student.id === 'stu_a')!;

  assert.equal(after.officialXp, before.officialXp);
  assert.deepEqual(after.unlockState.unlockedIds, before.unlockState.unlockedIds);
  assert.equal(after.rewardsSummary.totalChallenges, 0);
  assert.equal(after.rewardsSummary.totalStars, 0);
});

test('validates custom MCQ and fill_code activities and merges them ahead of built-in catalog', () => {
  const invalidMcq = validateCustomGameActivityInput({
    category: 'culture',
    level: '1APIC',
    difficulty: 'facile',
    kind: 'mcq',
    title: 'Ok',
    instruction: 'Choisis',
    explanation: 'Non',
    prompt: '?',
    options: ['Seule'],
    correctIndex: 0,
  });
  assert.equal(invalidMcq.ok, false);

  const validMcq = validateCustomGameActivityInput(
    {
      id: 'custom_test_1',
      category: 'culture',
      level: '1APIC',
      difficulty: 'facile',
      kind: 'mcq',
      title: 'Mémoire vive RAM',
      instruction: 'Choisis la bonne réponse.',
      explanation: 'La RAM stocke temporairement les données en cours d’utilisation.',
      prompt: 'Que signifie RAM ?',
      options: ['Random Access Memory', 'Read Always Mode', 'Remote App Memory'],
      correctIndex: 0,
    },
    { updatedBy: 'prof@example.com' }
  );
  assert.equal(validMcq.ok, true);
  if (!validMcq.ok) return;

  const validFill = validateCustomGameActivityInput({
    id: 'custom_test_2',
    category: 'python',
    level: '2APIC',
    difficulty: 'moyen',
    kind: 'fill_code',
    title: 'Afficher avec Python',
    instruction: 'Complète l’instruction pour afficher Bonjour.',
    explanation: 'La fonction print() affiche du texte dans la console Python.',
    codeBefore: '',
    codeAfter: '("Bonjour")',
    canonicalAnswer: 'print',
  });
  assert.equal(validFill.ok, true);
  if (!validFill.ok) return;

  const merged = mergeGameActivitiesWithCustom(ALL_GAME_ACTIVITIES, [
    validMcq.record,
    validFill.record,
  ]);
  assert.equal(merged.length, ALL_GAME_ACTIVITIES.length + 2);

  const round = buildGameRound(merged, {
    category: 'culture',
    level: '1APIC',
    difficulty: 'facile',
  });
  assert.equal(round[0].id, 'custom_test_1');
  assert.equal(round.length, 3);
});

test('delete history confirmation requires exact SUPPRIMER keyword and expected warning text', () => {
  assert.equal(DELETE_HISTORY_CONFIRM_WORD, 'SUPPRIMER');
  assert.equal(
    DELETE_HISTORY_CONFIRM_MESSAGE,
    "Tu es sûr ? Cette action est irréversible. L'historique des défis joués sera supprimé, mais les XP officiels et les notes ne seront PAS touchés."
  );
  assert.equal(isDeleteHistoryConfirmationValid(''), false);
  assert.equal(isDeleteHistoryConfirmationValid('supprimer'), false);
  assert.equal(isDeleteHistoryConfirmationValid('SUPPRIME'), false);
  assert.equal(isDeleteHistoryConfirmationValid('SUPPRIMER'), true);
  assert.equal(isDeleteHistoryConfirmationValid('  SUPPRIMER  '), true);
});

test('paginateGamesList slices students 5 per page and clamps out-of-range pages', () => {
  assert.equal(STUDENTS_PER_GAMES_PAGE, 5);
  const items = Array.from({ length: 12 }, (_, idx) => `stu_${idx + 1}`);

  const p1 = paginateGamesList(items, 1);
  assert.equal(p1.currentPage, 1);
  assert.equal(p1.totalPages, 3);
  assert.deepEqual(p1.pageItems, ['stu_1', 'stu_2', 'stu_3', 'stu_4', 'stu_5']);

  const p2 = paginateGamesList(items, 2);
  assert.equal(p2.currentPage, 2);
  assert.deepEqual(p2.pageItems, ['stu_6', 'stu_7', 'stu_8', 'stu_9', 'stu_10']);

  const p3 = paginateGamesList(items, 3);
  assert.equal(p3.currentPage, 3);
  assert.deepEqual(p3.pageItems, ['stu_11', 'stu_12']);

  // Clamping behavior when filter shrinks total items or invalid page requested
  const clampedHigh = paginateGamesList(items.slice(0, 4), 5);
  assert.equal(clampedHigh.currentPage, 1);
  assert.equal(clampedHigh.totalPages, 1);
  assert.equal(clampedHigh.pageItems.length, 4);

  const clampedLow = paginateGamesList(items, 0);
  assert.equal(clampedLow.currentPage, 1);

  const empty = paginateGamesList([], 2);
  assert.equal(empty.currentPage, 1);
  assert.equal(empty.totalPages, 1);
  assert.deepEqual(empty.pageItems, []);
});
