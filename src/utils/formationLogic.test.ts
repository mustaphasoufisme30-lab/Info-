import assert from 'node:assert/strict';
import test from 'node:test';
import { EXCEL_CHAPTERS, EXCEL_COURSE_OBJECTIVES } from '../data/excelFormationData.ts';
import {
  HTML_CHALLENGES,
  HTML_CHAPTERS,
  HTML_COURSE_OBJECTIVES,
  HTML_PRACTICE_EXERCISES,
} from '../data/htmlFormationData.ts';
import {
  PYTHON_CHAPTERS,
  PYTHON_COURSE_OBJECTIVES,
  PYTHON_PRESET_EXAMPLES,
} from '../data/pythonChaptersData.ts';
import {
  PYTHON_CHALLENGES,
  PYTHON_PRACTICE_EXERCISES,
} from '../data/pythonPracticeData.ts';
import {
  WORD_CHAPTERS,
  WORD_COURSE_OBJECTIVES,
  WORD_LESSONS,
} from '../data/wordFormationData.ts';
import {
  computeChapterProgress,
  computeOverallPythonSummary,
  computeTrackStats,
  createEmptyFormationProgress,
  createEmptyTrackProgress,
  evaluateQuizSet,
  getFormationPath,
  loadFormationProgress,
  markFormationItemCompleted,
  mergeFormationProgress,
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

test('HTML Web syllabus has all 13 chapters, 13 practice exercises across 3 levels, and 5 challenges', () => {
  assert.equal(HTML_CHAPTERS.length, 13);
  assert.ok(HTML_COURSE_OBJECTIVES.length >= 4);

  HTML_CHAPTERS.forEach((chapter, idx) => {
    assert.equal(chapter.number, idx + 1);
    assert.ok(chapter.title.trim().length > 5);
    assert.ok(chapter.topics.length >= 3);
    assert.ok(chapter.explanation.length >= 3);
    assert.ok(chapter.codeExample.includes('<'));
    assert.ok(chapter.illustrationElements.length >= 3);
    assert.ok(chapter.correctedExercises.length >= 1);
    assert.ok(chapter.quiz.length >= 3);
  });

  assert.equal(HTML_PRACTICE_EXERCISES.length, 13);
  assert.equal(
    HTML_PRACTICE_EXERCISES.filter((e) => e.level === 'debutant').length,
    5
  );
  assert.equal(
    HTML_PRACTICE_EXERCISES.filter((e) => e.level === 'intermediaire').length,
    4
  );
  assert.equal(
    HTML_PRACTICE_EXERCISES.filter((e) => e.level === 'avance').length,
    4
  );

  assert.equal(HTML_CHALLENGES.length, 5);
  assert.ok(HTML_CHALLENGES[4].visualModelItems && HTML_CHALLENGES[4].visualModelItems.length >= 3);
});

test('parseFormationRoute and getFormationPath map word, excel, web, and python routes cleanly', () => {
  assert.equal(parseFormationRoute('/formation/word'), 'word');
  assert.equal(parseFormationRoute('/formation/word/'), 'word');
  assert.equal(parseFormationRoute('/formation/excel'), 'excel');
  assert.equal(parseFormationRoute('/formation/excel/'), 'excel');
  assert.equal(parseFormationRoute('/formation/web'), 'web');
  assert.equal(parseFormationRoute('/formation/web/'), 'web');
  assert.equal(parseFormationRoute('/formation/html'), 'web');
  assert.equal(parseFormationRoute('/formation/python'), 'python');
  assert.equal(parseFormationRoute('/formation/python/'), 'python');
  assert.equal(parseFormationRoute('/formation/py'), 'python');
  assert.equal(parseFormationRoute('/'), null);
  assert.equal(parseFormationRoute('/lecons'), null);
  assert.equal(getFormationPath('word'), '/formation/word');
  assert.equal(getFormationPath('excel'), '/formation/excel');
  assert.equal(getFormationPath('web'), '/formation/web');
  assert.equal(getFormationPath('python'), '/formation/python');
});

test('Python syllabus has 14 chapters, 5 presets, 18 exercises across 3 levels, and 6 challenges', () => {
  assert.equal(PYTHON_CHAPTERS.length, 14);
  assert.ok(PYTHON_COURSE_OBJECTIVES.length >= 5);
  assert.equal(PYTHON_PRESET_EXAMPLES.length, 5);

  PYTHON_CHAPTERS.forEach((chapter, idx) => {
    assert.equal(chapter.number, idx + 1);
    assert.ok(chapter.title.trim().length > 3);
    assert.ok(chapter.objectives.length >= 2);
    assert.ok(chapter.explanation.length >= 3);
    assert.ok(chapter.codeExample.trim().length > 10);
    assert.ok(chapter.lineByLine.length >= 2);
    assert.ok(chapter.expectedOutput.trim().length > 0);
    assert.ok(chapter.illustrationItems.length >= 3);
    assert.ok(chapter.correctedExercises.length >= 1);
    assert.ok(chapter.quiz.length >= 3);
    chapter.quiz.forEach((q) => {
      assert.ok(q.options.length >= 2);
      assert.ok(q.correctIndex >= 0 && q.correctIndex < q.options.length);
    });
  });

  assert.equal(PYTHON_PRACTICE_EXERCISES.length, 18);
  assert.equal(
    PYTHON_PRACTICE_EXERCISES.filter((e) => e.level === 'debutant').length,
    6
  );
  assert.equal(
    PYTHON_PRACTICE_EXERCISES.filter((e) => e.level === 'intermediaire').length,
    6
  );
  assert.equal(
    PYTHON_PRACTICE_EXERCISES.filter((e) => e.level === 'avance').length,
    6
  );
  PYTHON_PRACTICE_EXERCISES.forEach((ex, idx) => {
    assert.equal(ex.number, idx + 1);
    assert.ok(ex.tests.length >= 1);
  });

  assert.equal(PYTHON_CHALLENGES.length, 6);
  PYTHON_CHALLENGES.forEach((ch, idx) => {
    assert.equal(ch.number, idx + 1);
    assert.ok(ch.tests.length >= 1);
  });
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

test('evaluateQuizSet, localStorage persistence, and mergeFormationProgress work safely', () => {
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
  assert.equal(loadedEmpty.web.completedIds.length, 0);

  const updated = {
    ...loadedEmpty,
    excel: {
      started: true,
      completedIds: ['excel-ch-1'],
      lastVisitedId: 'excel-ch-2',
      quizAnswers: { 'ex-1-q1': 0 },
    },
    web: {
      started: true,
      completedIds: ['web-ch-1', 'web-ch-2'],
      lastVisitedId: 'web-ch-3',
      quizAnswers: { 'web-1-q1': 0 },
    },
  };
  saveFormationProgress('student-1', updated, mockStorage);
  const reloaded = loadFormationProgress('student-1', mockStorage);
  assert.deepEqual(reloaded.excel.completedIds, ['excel-ch-1']);
  assert.deepEqual(reloaded.web.completedIds, ['web-ch-1', 'web-ch-2']);

  const local = createEmptyFormationProgress();
  local.web.completedIds = ['web-ch-1'];
  local.webLab.exercises['prac-n1-title'] = {
    passed: false,
    score: 10,
    maxScore: 20,
    updatedAt: '2026-12-12T01:00:00Z',
  };
  const merged = mergeFormationProgress(local, {
    web: { started: true, completedIds: ['web-ch-2'], quizAnswers: {} },
    webLab: {
      exercises: {
        'prac-n1-title': {
          passed: true,
          score: 20,
          maxScore: 20,
          updatedAt: '2026-12-12T02:00:00Z',
        },
      },
      challenges: {},
    },
  });
  assert.deepEqual(merged.web.completedIds.sort(), ['web-ch-1', 'web-ch-2']);
  assert.equal(merged.webLab.exercises['prac-n1-title'].passed, true);
  assert.equal(merged.webLab.exercises['prac-n1-title'].score, 20);

  const pySummary = computeOverallPythonSummary(
    {
      started: true,
      completedIds: ['py-chap-1', 'py-chap-2'],
      quizAnswers: { q1: 0 },
    },
    {
      exercises: {
        'py-ex-1': { passed: true, score: 20, maxScore: 20, updatedAt: '' },
      },
      challenges: {
        'py-chal-1': { passed: true, score: 20, maxScore: 20, updatedAt: '' },
      },
    },
    PYTHON_CHAPTERS.map((c) => c.id),
    PYTHON_PRACTICE_EXERCISES.map((e) => e.id),
    PYTHON_CHALLENGES.map((ch) => ch.id)
  );
  assert.equal(pySummary.completedChapters, 2);
  assert.equal(pySummary.passedExercises, 1);
  assert.equal(pySummary.passedChallenges, 1);
  assert.equal(pySummary.overallPercent, Math.round((4 / (14 + 18 + 6)) * 100));
});
