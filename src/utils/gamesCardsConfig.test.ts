import test from 'node:test';
import assert from 'node:assert/strict';
import type { GameResultRecord } from '../types';
import {
  DEFAULT_GAME_CATEGORY_STATUSES,
  GAME_CARDS_CONFIG,
  TOTAL_GAME_MAX_XP,
  computeGameRoundXpAward,
  computeStudentGameXpProgress,
  resolveEffectiveCategoryStatuses,
  sanitizeGameCategoryOverrides,
  sanitizeGameCategoryStatuses,
  setSingleCategoryOverride,
  toggleSingleCategoryStatus,
} from './gamesCardsConfig';

function makeRecord(overrides: Partial<GameResultRecord> & { id: string }): GameResultRecord {
  return {
    studentId: 'stu_1',
    categoryId: 'culture',
    level: '1APIC',
    difficulty: 'facile',
    score: 3,
    correctCount: 3,
    wrongCount: 0,
    total: 3,
    percent: 100,
    stars: 3,
    durationSeconds: 30,
    encouragement: 'Bravo',
    details: [],
    attemptKey: overrides.id,
    completedAt: '2026-12-19T12:00:00.000Z',
    ...overrides,
  };
}

test('defines exactly 8 cards in order with exact XP thresholds totaling 2 000 XP', () => {
  assert.equal(GAME_CARDS_CONFIG.length, 8);
  assert.deepEqual(
    GAME_CARDS_CONFIG.map((c) => c.order),
    [1, 2, 3, 4, 5, 6, 7, 8]
  );
  assert.deepEqual(
    GAME_CARDS_CONFIG.map((c) => c.maxXp),
    [40, 100, 160, 220, 280, 340, 400, 460]
  );
  assert.equal(TOTAL_GAME_MAX_XP, 2000);
  assert.deepEqual(
    GAME_CARDS_CONFIG.map((c) => c.colorKey),
    ['bleu', 'vert', 'orange', 'violet', 'turquoise', 'violet', 'vert', 'bleu']
  );
});

test('category statuses are independent and toggling one never affects the others', () => {
  const initial = sanitizeGameCategoryStatuses(undefined);
  assert.deepEqual(initial, DEFAULT_GAME_CATEGORY_STATUSES);

  // Must NOT lock all categories arbitrarily by default
  const openCount = Object.values(initial).filter((s) => s === 'open').length;
  assert.ok(openCount >= 1 && openCount < 8);

  const toggledPython = toggleSingleCategoryStatus(initial, 'python', 'open');
  assert.equal(toggledPython.python, 'open');
  assert.equal(toggledPython.robotique, initial.robotique);
  assert.equal(toggledPython.culture, initial.culture);
  assert.equal(toggledPython.cybersecurite, initial.cybersecurite);
  assert.equal(toggledPython.logique, initial.logique);

  const lockedCulture = toggleSingleCategoryStatus(toggledPython, 'culture', 'locked');
  assert.equal(lockedCulture.culture, 'locked');
  assert.equal(lockedCulture.html_css, initial.html_css);
  assert.equal(lockedCulture.python, 'open');
});

test('anti-cheat awards 0 XP for unfinished or 0% rounds', () => {
  assert.equal(
    computeGameRoundXpAward({
      categoryId: 'culture',
      difficulty: 'difficile',
      percent: 100,
      completed: false,
    }),
    0
  );
  assert.equal(
    computeGameRoundXpAward({
      categoryId: 'culture',
      difficulty: 'facile',
      percent: 0,
      completed: true,
    }),
    0
  );
  assert.equal(
    computeGameRoundXpAward({
      categoryId: 'python',
      difficulty: 'difficile',
      percent: 100,
      completed: true,
    }),
    50
  );
});

test('prevents duplicate XP on replayed challenges and enforces dynamic teacher thresholds & total cap', () => {
  // Repeating the exact same (culture, 1APIC, facile) 4 times MUST count only ONCE (20 XP)
  const records: GameResultRecord[] = [
    makeRecord({ id: 'a1', categoryId: 'culture', level: '1APIC', difficulty: 'facile', percent: 67 }),
    makeRecord({ id: 'a2', categoryId: 'culture', level: '1APIC', difficulty: 'facile', percent: 100 }),
    makeRecord({ id: 'a3', categoryId: 'culture', level: '1APIC', difficulty: 'facile', percent: 100 }),
    makeRecord({ id: 'a4', categoryId: 'culture', level: '1APIC', difficulty: 'facile', percent: 100 }),
    // Push culture far beyond its 40 XP default cap using spoofed gameXpEarned
    makeRecord({ id: 'a5', categoryId: 'culture', level: '1APIC', difficulty: 'moyen', gameXpEarned: 999 }),
  ];

  const summary = computeStudentGameXpProgress(records);
  assert.equal(summary.byCategory.culture.earnedXp, 40);
  assert.equal(summary.byCategory.culture.remainingXp, 0);
  assert.equal(summary.byCategory.culture.percent, 100);
  assert.equal(summary.totalEarnedXp, 40);
  assert.equal(summary.totalMaxXp, 2000);

  // If teacher updates Culture informatique threshold from 40 to 80 XP, card cap & total update immediately
  const customSummary = computeStudentGameXpProgress(records, { culture: 80 });
  assert.equal(customSummary.byCategory.culture.maxXp, 80);
  assert.equal(customSummary.byCategory.culture.earnedXp, 80);
  assert.equal(customSummary.totalMaxXp, 2040);

  // Even if every category reports 9999 spoofed XP, total strictly caps at 2 000 XP by default
  const massive = GAME_CARDS_CONFIG.map((cfg, idx) =>
    makeRecord({
      id: `m_${idx}`,
      categoryId: cfg.id,
      level: '3APIC',
      difficulty: 'difficile',
      gameXpEarned: 9999,
    })
  );
  const capped = computeStudentGameXpProgress(massive);
  assert.equal(capped.totalEarnedXp, 2000);
  assert.equal(capped.totalRemainingXp, 0);
  assert.equal(capped.overallPercent, 100);
});

test('teacher open/locked overrides take immediate effect for students while auto follows official XP', () => {
  // Student Hiba Mahfoud with 47 XP -> only culture (40 XP) unlocked automatically
  const unlockById = {
    culture: { unlocked: true },
    html_css: { unlocked: false },
    scratch: { unlocked: false },
    python: { unlocked: false },
    excel: { unlocked: false },
    robotique: { unlocked: false },
    cybersecurite: { unlocked: false },
    logique: { unlocked: false },
  };

  // No overrides -> auto XP applies
  const autoRes = resolveEffectiveCategoryStatuses({
    hasStudent: true,
    unlockById,
    teacherOverrides: undefined,
  });
  assert.equal(autoRes.statuses.culture, 'open');
  assert.equal(autoRes.statuses.python, 'locked');

  // Teacher opens Python for testing -> immediately open even for 0 XP student or visitor
  const withPythonOpen = setSingleCategoryOverride(autoRes.overrides, 'python', 'open');
  const openRes = resolveEffectiveCategoryStatuses({
    hasStudent: false,
    unlockById,
    teacherOverrides: withPythonOpen,
  });
  assert.equal(openRes.statuses.python, 'open');
  assert.equal(openRes.statuses.culture, 'locked'); // no student connected -> auto stays locked

  // Teacher sets Culture to 'locked' -> student who reached XP threshold (47 >= 40 XP) STAYS automatically open!
  const withCultureLocked = setSingleCategoryOverride(withPythonOpen, 'culture', 'locked');
  const lockedRes = resolveEffectiveCategoryStatuses({
    hasStudent: true,
    unlockById,
    teacherOverrides: withCultureLocked,
  });
  assert.equal(lockedRes.statuses.culture, 'open');
  assert.equal(lockedRes.statuses.python, 'open');
  assert.equal(lockedRes.statuses.html_css, 'locked');

  // Visitor (no student connected) still sees Culture locked when no 'open' override is set
  const guestLockedRes = resolveEffectiveCategoryStatuses({
    hasStudent: false,
    unlockById,
    teacherOverrides: withCultureLocked,
  });
  assert.equal(guestLockedRes.statuses.culture, 'locked');
  assert.equal(guestLockedRes.statuses.python, 'open');

  // Teacher returns Culture back to auto -> Hiba (47 XP) keeps Culture unlocked immediately
  const backToAuto = setSingleCategoryOverride(withCultureLocked, 'culture', 'auto');
  assert.equal('culture' in sanitizeGameCategoryOverrides(backToAuto), false);
  const restoredRes = resolveEffectiveCategoryStatuses({
    hasStudent: true,
    unlockById,
    teacherOverrides: backToAuto,
  });
  assert.equal(restoredRes.statuses.culture, 'open');
  assert.equal(restoredRes.statuses.python, 'open');
});
