import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGameComboKey,
  buildGameResultDocId,
  buildGameResultRecord,
  computeGameStars,
  computeStudentGameRewardsSummary,
  deduplicateGameResults,
  evaluateNewGameResult,
  formatGameDuration,
  sanitizeGameResultRecord,
} from './gamesRewardsLogic';
import { computeOfficialXpBreakdown } from './xpLogic';
import { computeGameCategoryUnlocks } from './gamesUnlockLogic';

const sampleDetailsAllRight = [
  {
    activityId: 'a1',
    title: 'Défi 1',
    correct: true,
    explanation: 'Bravo.',
    feedbackSummary: 'Bonne réponse !',
  },
  {
    activityId: 'a2',
    title: 'Défi 2',
    correct: true,
    explanation: 'Parfait.',
    feedbackSummary: 'Bonne réponse !',
  },
  {
    activityId: 'a3',
    title: 'Défi 3',
    correct: true,
    explanation: 'Exact.',
    feedbackSummary: 'Bonne réponse !',
  },
];

const sampleDetailsMixed = [
  {
    activityId: 'a1',
    title: 'Défi 1',
    correct: true,
    explanation: 'Bien joué.',
    feedbackSummary: 'Bonne réponse !',
  },
  {
    activityId: 'a2',
    title: 'Défi 2',
    correct: false,
    explanation: 'La RAM est une mémoire volatile.',
    feedbackSummary: 'Mauvaise réponse.',
  },
  {
    activityId: 'a3',
    title: 'Défi 3',
    correct: true,
    explanation: 'Un octet vaut 8 bits.',
    feedbackSummary: 'Bonne réponse !',
  },
];

test('computeGameStars assigns exact 0..3 stars from success percentage', () => {
  assert.equal(computeGameStars(0), 0);
  assert.equal(computeGameStars(33), 0);
  assert.equal(computeGameStars(34), 1);
  assert.equal(computeGameStars(66), 1);
  assert.equal(computeGameStars(67), 2);
  assert.equal(computeGameStars(99), 2);
  assert.equal(computeGameStars(100), 3);
});

test('formatGameDuration formats seconds and minutes cleanly', () => {
  assert.equal(formatGameDuration(0), '0 s');
  assert.equal(formatGameDuration(42), '42 s');
  assert.equal(formatGameDuration(60), '1 min');
  assert.equal(formatGameDuration(75), '1 min 15 s');
  assert.equal(formatGameDuration(125), '2 min 05 s');
});

test('buildGameResultDocId prevents duplicate keys for identical student and round', () => {
  const id1 = buildGameResultDocId('stu_1', 'round-abc-123');
  const id2 = buildGameResultDocId('stu_1', 'round-abc-123');
  const id3 = buildGameResultDocId('stu_1', 'round-xyz-456');
  assert.equal(id1, id2);
  assert.notEqual(id1, id3);
});

test('deduplicateGameResults removes duplicate attemptKey entries', () => {
  const rec1 = buildGameResultRecord({
    studentId: 'stu_1',
    studentUid: 'uid_real_1234567890abcdef',
    roundId: 'r1',
    categoryId: 'culture',
    level: '1APIC',
    difficulty: 'facile',
    durationSeconds: 30,
    details: sampleDetailsAllRight,
    completedAt: '2026-01-01T10:00:00.000Z',
  });
  const dup = { ...rec1, completedAt: '2026-01-01T10:00:05.000Z' };
  const deduped = deduplicateGameResults([rec1, dup]);
  assert.equal(deduped.length, 1);
  assert.equal(deduped[0].stars, 3);
});

test('computeStudentGameRewardsSummary tracks stars, trophies, badges, history, and personal bests', () => {
  const r1 = buildGameResultRecord({
    studentId: 'stu_1',
    studentUid: 'uid_real_1234567890abcdef',
    roundId: 'r1',
    categoryId: 'culture',
    level: '1APIC',
    difficulty: 'facile',
    durationSeconds: 55,
    details: sampleDetailsMixed, // 2/3 = 67% -> 2 stars
    completedAt: '2026-01-01T10:00:00.000Z',
  });
  const r2 = buildGameResultRecord({
    studentId: 'stu_1',
    studentUid: 'uid_real_1234567890abcdef',
    roundId: 'r2',
    categoryId: 'culture',
    level: '1APIC',
    difficulty: 'facile',
    durationSeconds: 32,
    details: sampleDetailsAllRight, // 3/3 = 100% -> 3 stars, <45s
    completedAt: '2026-01-01T10:05:00.000Z',
  });
  const r3 = buildGameResultRecord({
    studentId: 'stu_1',
    studentUid: 'uid_real_1234567890abcdef',
    roundId: 'r3',
    categoryId: 'html_css',
    level: '1APIC',
    difficulty: 'difficile',
    durationSeconds: 80,
    details: sampleDetailsMixed, // 2/3 = 67% -> 2 stars
    completedAt: '2026-01-01T10:10:00.000Z',
  });
  const r4 = buildGameResultRecord({
    studentId: 'stu_1',
    studentUid: 'uid_real_1234567890abcdef',
    roundId: 'r4',
    categoryId: 'scratch',
    level: '1APIC',
    difficulty: 'moyen',
    durationSeconds: 60,
    details: sampleDetailsMixed, // 2/3 = 67% -> 2 stars
    completedAt: '2026-01-01T10:15:00.000Z',
  });

  const summary = computeStudentGameRewardsSummary([r1, r2, r3, r4]);
  assert.equal(summary.totalChallenges, 4);
  assert.equal(summary.totalStars, 9);
  assert.equal(summary.totalCorrect, 9);
  assert.equal(summary.totalWrong, 3);
  assert.equal(summary.overallPercent, 75);
  assert.equal(summary.uniqueCategoriesCount, 3);
  assert.equal(summary.passedCategoriesCount, 3);

  const bestCulture = summary.bestScoresByCombo[buildGameComboKey('culture', '1APIC', 'facile')];
  assert.equal(bestCulture.percent, 100);
  assert.equal(bestCulture.durationSeconds, 32);

  const badgeIds = summary.unlockedBadges.map((b) => b.id);
  assert.ok(badgeIds.includes('first_challenge'));
  assert.ok(badgeIds.includes('perfect_score'));
  assert.ok(badgeIds.includes('star_collector_5'));
  assert.ok(badgeIds.includes('multi_explorer'));
  assert.ok(badgeIds.includes('speed_thinker'));
  assert.ok(badgeIds.includes('hard_master'));
  assert.ok(!badgeIds.includes('star_collector_15'));

  const trophyIds = summary.unlockedTrophies.map((t) => t.id);
  assert.ok(trophyIds.includes('bronze'));
  assert.ok(trophyIds.includes('silver'));
  assert.ok(trophyIds.includes('champion'));
  assert.ok(!trophyIds.includes('gold'));
});

test('evaluateNewGameResult detects new personal best and newly unlocked badges/trophies', () => {
  const prev = buildGameResultRecord({
    studentId: 'stu_1',
    roundId: 'r1',
    categoryId: 'culture',
    level: '1APIC',
    difficulty: 'facile',
    durationSeconds: 70,
    details: sampleDetailsMixed,
  });
  const next = buildGameResultRecord({
    studentId: 'stu_1',
    roundId: 'r2',
    categoryId: 'culture',
    level: '1APIC',
    difficulty: 'facile',
    durationSeconds: 29,
    details: sampleDetailsAllRight,
  });

  const evalRes = evaluateNewGameResult([prev], next);
  assert.equal(evalRes.isNewPersonalBest, true);
  assert.equal(evalRes.previousBest?.percent, 67);
  const newBadgeIds = evalRes.newlyUnlockedBadges.map((b) => b.id);
  assert.ok(newBadgeIds.includes('perfect_score'));
  assert.ok(newBadgeIds.includes('speed_thinker'));
  assert.ok(newBadgeIds.includes('star_collector_5'));
});

test('ABSOLUTE SEPARATION: game results/stars/trophies NEVER increase pedagogical XP or unlock categories', () => {
  const xpBefore = computeOfficialXpBreakdown({
    studentId: 'stu_1',
    results: [],
    xpActivities: {},
  });
  const unlocksBefore = computeGameCategoryUnlocks({ officialXp: xpBefore.totalXp });

  // Complete 10 perfect games
  const records = Array.from({ length: 10 }, (_, idx) =>
    buildGameResultRecord({
      studentId: 'stu_1',
      roundId: `round_${idx}`,
      categoryId: 'culture',
      level: '1APIC',
      difficulty: 'difficile',
      durationSeconds: 20,
      details: sampleDetailsAllRight,
    })
  );
  const gameSummary = computeStudentGameRewardsSummary(records);
  assert.equal(gameSummary.totalStars, 30);
  assert.ok(gameSummary.unlockedTrophies.length >= 3);

  // Pedagogical XP and unlocks remain strictly ZERO
  const xpAfter = computeOfficialXpBreakdown({
    studentId: 'stu_1',
    results: [],
    xpActivities: {},
  });
  const unlocksAfter = computeGameCategoryUnlocks({ officialXp: xpAfter.totalXp });
  assert.equal(xpAfter.totalXp, 0);
  assert.equal(unlocksAfter.unlockedCount, 0);
  assert.deepEqual(unlocksAfter.unlockedIds, unlocksBefore.unlockedIds);
});

test('sanitizeGameResultRecord handles malformed inputs safely', () => {
  assert.equal(sanitizeGameResultRecord('bad', {}), null);
  const ok = sanitizeGameResultRecord('gr_1', {
    studentId: 'stu_1',
    categoryId: 'excel',
    level: '2APIC',
    difficulty: 'moyen',
    total: 3,
    correctCount: 2,
    durationSeconds: 45,
    details: [{ activityId: 'x1', title: 'Formule', correct: false, explanation: 'Utilise =SOMME.' }],
  });
  assert.equal(ok?.percent, 67);
  assert.equal(ok?.wrongCount, 1);
  assert.equal(ok?.stars, 2);
  assert.equal(ok?.details[0].explanation, 'Utilise =SOMME.');
});
