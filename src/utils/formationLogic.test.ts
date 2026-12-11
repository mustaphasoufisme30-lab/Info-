import assert from 'node:assert/strict';
import test from 'node:test';
import { EXCEL_CHAPTERS, EXCEL_COURSE_OBJECTIVES } from '../data/excelFormationData.ts';
import {
  WORD_CHAPTERS,
  WORD_COURSE_OBJECTIVES,
  WORD_LESSONS,
} from '../data/wordFormationData.ts';
import {
  computeChapterProgress,
  computeTrackStats,
  createEmptyTrackProgress,
  evaluateQuizSet,
  getFormationPath,
  loadFormationProgress,
  markFormationItemCompleted,
  parseFormationRoute,
  resolveResumeLessonId,
  saveFormationProgress,
  toggleFormationCompleted,
} from './formationLogic.ts';

test('Word syllabus has all 20 progressive lessons across 5 chapters with full content', () => {
  assert.equal(WORD_CHAPTERS.length, 5);
  assert.equal(WORD_LESSONS.length, 20);
  assert.ok(WORD_COURSE_OBJECTIVES.length >= 4);

  const chapterIds = new Set(WORD_CHAPTERS.map((c) => c.id));
  WORD_LESSONS.forEach((lesson, idx) => {
    assert.equal(lesson.number, idx + 1);
    assert.ok(chapterIds.has(lesson.chapterId), `Invalid chapterId on ${lesson.id}`);
    assert.ok(lesson.title.trim().length > 5);
    assert.ok(lesson.explanation.length >= 2);
    assert.ok(lesson.activeRibbonControls.length >= 1);
    assert.ok(lesson.steps.length >= 2);
    assert.ok(lesson.tip.trim().length > 10);
    assert.ok(lesson.mistakeToAvoid.trim().length > 10);
    assert.ok(lesson.exercise.instructions.length >= 2);
    assert.ok(lesson.exercise.solutionSteps.length >= 2);
    assert.ok(lesson.visualResultLines.length >= 2);
    assert.ok(lesson.quiz.length >= 2);
    lesson.quiz.forEach((q) => {
      assert.ok(q.options.length >= 3);
      assert.ok(q.correctIndex >= 0 && q.correctIndex < q.options.length);
      assert.ok(q.explanation.trim().length > 5);
    });
  });
});

test('Excel syllabus has all 9 chapters with French formulas, examples, exercises, and 3-question quizzes', () => {
  assert.equal(EXCEL_CHAPTERS.length, 9);
  assert.ok(EXCEL_COURSE_OBJECTIVES.length >= 4);

  EXCEL_CHAPTERS.forEach((chapter, idx) => {
    assert.equal(chapter.number, idx + 1);
    assert.ok(chapter.title.trim().length > 5);
    assert.ok(chapter.intro.trim().length > 15);
    assert.ok(chapter.objectives.length >= 2);
    assert.ok(chapter.explanation.length >= 2);
    assert.ok(chapter.versionNote.trim().length > 10);
    assert.ok(chapter.syntaxTitle.trim().length > 5);
    assert.ok(chapter.syntaxFormula.trim().length > 3);
    assert.ok(chapter.syntaxArgs.length >= 1);
    assert.ok(chapter.exampleTable.headers.length >= 3);
    assert.ok(chapter.exampleTable.rows.length >= 3);
    assert.ok(chapter.steps.length >= 3);
    assert.ok(chapter.expectedResult.trim().length > 10);
    assert.ok(chapter.tip.trim().length > 10);
    assert.ok(chapter.mistakeToAvoid.trim().length > 10);
    assert.ok(chapter.correctedExercises.length >= 2);
    assert.ok(chapter.quiz.length >= 3);
    chapter.quiz.forEach((q) => {
      assert.ok(q.options.length >= 3);
      assert.ok(q.correctIndex >= 0 && q.correctIndex < q.options.length);
      assert.ok(q.explanation.trim().length > 5);
    });
  });

  // Verify French syntax functions and version note on lookup chapter
  const siChapter = EXCEL_CHAPTERS[2];
  assert.match(siChapter.syntaxFormula, /=SI\(/);
  assert.match(siChapter.syntaxFormula, /;/);

  const lookupChapter = EXCEL_CHAPTERS[4];
  assert.match(lookupChapter.syntaxFormula, /RECHERCHEV\(/);
  assert.match(lookupChapter.syntaxFormula, /RECHERCHEX\(/);
  assert.match(lookupChapter.versionNote, /2021|365/);

  assert.match(EXCEL_CHAPTERS[5].syntaxFormula, /SOMME\.SI\(/);
  assert.match(EXCEL_CHAPTERS[6].syntaxFormula, /NB\.SI\(/);
  assert.match(EXCEL_CHAPTERS[7].syntaxFormula, /SOMME\.SI\.ENS\(/);
  assert.match(EXCEL_CHAPTERS[8].syntaxFormula, /NB\.SI\.ENS\(/);
});

test('parseFormationRoute and getFormationPath map routes cleanly', () => {
  assert.equal(parseFormationRoute('/formation/word'), 'word');
  assert.equal(parseFormationRoute('/formation/word/'), 'word');
  assert.equal(parseFormationRoute('/formation/excel'), 'excel');
  assert.equal(parseFormationRoute('/formation/excel/'), 'excel');
  assert.equal(parseFormationRoute('/'), null);
  assert.equal(parseFormationRoute('/lecons'), null);
  assert.equal(getFormationPath('word'), '/formation/word');
  assert.equal(getFormationPath('excel'), '/formation/excel');
});

test('computeTrackStats handles Start, Continue, and Review states accurately', () => {
  const ids = WORD_LESSONS.map((l) => l.id);
  const initial = createEmptyTrackProgress();
  const s0 = computeTrackStats(ids, initial);
  assert.equal(s0.total, 20);
  assert.equal(s0.completedCount, 0);
  assert.equal(s0.percent, 0);
  assert.equal(s0.ctaMode, 'start');

  const p1 = toggleFormationCompleted(initial, ids[0]);
  const s1 = computeTrackStats(ids, p1);
  assert.equal(s1.completedCount, 1);
  assert.equal(s1.remainingCount, 19);
  assert.equal(s1.percent, 5);
  assert.equal(s1.ctaMode, 'continue');

  let completedAll = p1;
  for (const id of ids) {
    completedAll = markFormationItemCompleted(completedAll, id);
  }
  const sAll = computeTrackStats(ids, completedAll);
  assert.equal(sAll.completedCount, 20);
  assert.equal(sAll.remainingCount, 0);
  assert.equal(sAll.percent, 100);
  assert.equal(sAll.ctaMode, 'review');
});

test('resolveResumeLessonId and computeChapterProgress guide learner resumption', () => {
  const ids = ['w1', 'w2', 'w3', 'w4'];
  assert.equal(resolveResumeLessonId(ids, createEmptyTrackProgress()), 'w1');
  assert.equal(
    resolveResumeLessonId(ids, {
      started: true,
      completedIds: ['w1'],
      lastVisitedId: 'w3',
      quizAnswers: {},
    }),
    'w3'
  );
  assert.equal(
    resolveResumeLessonId(ids, {
      started: true,
      completedIds: ['w1', 'w3'],
      lastVisitedId: 'w3',
      quizAnswers: {},
    }),
    'w2'
  );

  const chapterProg = computeChapterProgress(['w1', 'w2', 'w3', 'w4'], ['w1', 'w3']);
  assert.deepEqual(chapterProg, { completed: 2, total: 4, percent: 50 });
});

test('evaluateQuizSet and localStorage persistence helpers work safely', () => {
  const sampleQuiz = EXCEL_CHAPTERS[2].quiz;
  const answers = {
    [sampleQuiz[0].id]: sampleQuiz[0].correctIndex,
    [sampleQuiz[1].id]: (sampleQuiz[1].correctIndex + 1) % sampleQuiz[1].options.length,
  };
  const evalResult = evaluateQuizSet(sampleQuiz, answers);
  assert.equal(evalResult.total, 3);
  assert.equal(evalResult.answeredCount, 2);
  assert.equal(evalResult.correctCount, 1);
  assert.equal(evalResult.percent, 33);

  const memoryStore = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => memoryStore.get(k) ?? null,
    setItem: (k: string, v: string) => {
      memoryStore.set(k, v);
    },
  };
  const loadedEmpty = loadFormationProgress('student-1', mockStorage);
  assert.equal(loadedEmpty.word.completedIds.length, 0);

  const updated = {
    ...loadedEmpty,
    excel: {
      started: true,
      completedIds: ['excel-ch-1'],
      lastVisitedId: 'excel-ch-2',
      quizAnswers: { 'ex-1-q1': 0 },
    },
  };
  saveFormationProgress('student-1', updated, mockStorage);
  const reloaded = loadFormationProgress('student-1', mockStorage);
  assert.deepEqual(reloaded.excel.completedIds, ['excel-ch-1']);
  assert.equal(reloaded.excel.lastVisitedId, 'excel-ch-2');
});
