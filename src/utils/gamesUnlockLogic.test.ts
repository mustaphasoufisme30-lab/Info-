import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_GAME_UNLOCK_THRESHOLDS,
  computeGameCategoryUnlocks,
  mergePermanentlyUnlockedCategories,
  sanitizeGameUnlockThresholds,
  sanitizeUnlockedGameCategories,
  validateGameUnlockThresholds,
} from './gamesUnlockLogic';
import { GAME_CATEGORIES } from './gamesSessionLogic';

test('exact 8 categories order and default XP thresholds match specification', () => {
  assert.deepEqual(
    GAME_CATEGORIES.map((c) => ({ order: c.order, id: c.id, threshold: DEFAULT_GAME_UNLOCK_THRESHOLDS[c.id] })),
    [
      { order: 1, id: 'culture', threshold: 40 },
      { order: 2, id: 'html_css', threshold: 100 },
      { order: 3, id: 'scratch', threshold: 160 },
      { order: 4, id: 'python', threshold: 220 },
      { order: 5, id: 'excel', threshold: 280 },
      { order: 6, id: 'robotique', threshold: 340 },
      { order: 7, id: 'cybersecurite', threshold: 400 },
      { order: 8, id: 'logique', threshold: 460 },
    ]
  );
});

test('0 XP student has all 8 categories locked and next target is Culture informatique (40 XP)', () => {
  const result = computeGameCategoryUnlocks({ officialXp: 0 });
  assert.equal(result.unlockedCount, 0);
  assert.equal(result.allUnlocked, false);
  assert.deepEqual(result.unlockedIds, []);
  assert.equal(result.nextLockedCategory?.id, 'culture');
  assert.equal(result.nextLockedCategory?.threshold, 40);
  assert.equal(result.nextLockedCategory?.xpMissing, 40);
  assert.equal(result.nextLockedCategory?.progressPercent, 0);
});

test('39.5 XP does not unlock Culture informatique; missing 0.5 XP', () => {
  const result = computeGameCategoryUnlocks({ officialXp: 39.5 });
  assert.equal(result.unlockedCount, 0);
  assert.equal(result.nextLockedCategory?.id, 'culture');
  assert.equal(result.nextLockedCategory?.xpMissing, 0.5);
  assert.equal(result.nextLockedCategory?.progressPercent, 99);
});

test('exact user example: Hiba Mahfoud (47 XP) automatically unlocks Culture informatique (40 XP) only', () => {
  const result = computeGameCategoryUnlocks({ officialXp: 47 });
  assert.deepEqual(result.unlockedIds, ['culture']);
  assert.deepEqual(result.newlyUnlockedIds, ['culture']);
  assert.equal(result.unlockedCount, 1);
  assert.equal(result.needsPersistenceSync, true);
  assert.equal(result.nextLockedCategory?.id, 'html_css');
  assert.equal(result.nextLockedCategory?.threshold, 100);
  assert.equal(result.nextLockedCategory?.xpMissing, 53);
});

test('200 XP unlocks 1..2 ONLY (Culture 40 & HTML/CSS 100); Scratch (160) unlocked too -> 1..3 unlocked, Python (220) next', () => {
  const result = computeGameCategoryUnlocks({ officialXp: 200 });

  assert.deepEqual(result.unlockedIds, ['culture', 'html_css', 'scratch']);
  assert.deepEqual(result.newlyUnlockedIds, ['culture', 'html_css', 'scratch']);
  assert.equal(result.unlockedCount, 3);
  assert.equal(result.needsPersistenceSync, true);

  const byId = Object.fromEntries(result.categories.map((c) => [c.id, c]));

  // Python (220) is the next category to unlock
  assert.equal(byId.python.unlocked, false);
  assert.equal(byId.python.isNextToUnlock, true);
  assert.equal(byId.python.xpMissing, 20);
  assert.equal(byId.python.progressPercent, 91);
  assert.equal(byId.python.hasEnoughXpButBlocked, false);

  assert.equal(byId.excel.unlocked, false);
  assert.equal(byId.excel.blockedByCategoryId, 'python');
  assert.equal(byId.robotique.unlocked, false);
  assert.equal(byId.cybersecurite.unlocked, false);
  assert.equal(byId.logique.unlocked, false);
});

test('340 XP unlocks 1..6 in order (up to Robotique 340); Cybersécurité (400) is next', () => {
  const result = computeGameCategoryUnlocks({ officialXp: 340 });
  assert.deepEqual(result.unlockedIds, [
    'culture',
    'html_css',
    'scratch',
    'python',
    'excel',
    'robotique',
  ]);
  assert.equal(result.unlockedCount, 6);
  assert.equal(result.nextLockedCategory?.id, 'cybersecurite');
  assert.equal(result.nextLockedCategory?.threshold, 400);
  assert.equal(result.nextLockedCategory?.xpMissing, 60);
});

test('460 XP unlocks all 8 categories including Logique et algorithmes (460)', () => {
  const result = computeGameCategoryUnlocks({ officialXp: 460 });
  assert.equal(result.allUnlocked, true);
  assert.equal(result.unlockedCount, 8);
  assert.equal(result.nextLockedCategory, null);
});

test('sequential rule still blocks later category if teacher lowers its threshold below an earlier locked category', () => {
  const result = computeGameCategoryUnlocks({
    officialXp: 180,
    thresholds: { python: 300, excel: 150 },
  });
  const byId = Object.fromEntries(result.categories.map((c) => [c.id, c]));
  assert.equal(byId.python.isNextToUnlock, true);
  assert.equal(byId.excel.unlocked, false);
  assert.equal(byId.excel.hasEnoughXpButBlocked, true);
  assert.equal(byId.excel.blockedByCategoryId, 'python');
  assert.equal(byId.excel.blockedByOrder, 4);
});

test('permanent unlocks are preserved even if XP drops or teacher raises thresholds', () => {
  const raisedThresholds = {
    ...DEFAULT_GAME_UNLOCK_THRESHOLDS,
    culture: 100,
    html_css: 150,
    scratch: 200,
  };
  const result = computeGameCategoryUnlocks({
    officialXp: 85,
    thresholds: raisedThresholds,
    persistedUnlockedIds: ['culture', 'html_css', 'scratch'],
  });
  assert.deepEqual(result.unlockedIds, ['culture', 'html_css', 'scratch']);
  assert.deepEqual(result.newlyUnlockedIds, []);
  assert.equal(result.needsPersistenceSync, false);
  for (const id of ['culture', 'html_css', 'scratch'] as const) {
    const status = result.categories.find((c) => c.id === id);
    assert.equal(status?.unlocked, true);
    assert.equal(status?.permanentlyUnlocked, true);
  }
  assert.equal(result.nextLockedCategory?.id, 'python');
});

test('mergePermanentlyUnlockedCategories is monotonic and ignores invalid IDs', () => {
  const merged = mergePermanentlyUnlockedCategories(
    ['scratch', 'fake_category', 'culture', 'culture'],
    ['html_css']
  );
  assert.deepEqual(merged, ['culture', 'html_css', 'scratch']);
});

test('sanitizeUnlockedGameCategories filters unknown entries and preserves order', () => {
  assert.deepEqual(sanitizeUnlockedGameCategories(['logique', 'bad', 123, 'culture']), [
    'culture',
    'logique',
  ]);
  assert.deepEqual(sanitizeUnlockedGameCategories(null), []);
});

test('teacher threshold validation accepts valid integers and rejects invalid inputs', () => {
  const valid = validateGameUnlockThresholds({
    culture: 20,
    html_css: '50',
    scratch: 0,
    python: 300,
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.thresholds.culture, 20);
    assert.equal(valid.thresholds.html_css, 50);
    assert.equal(valid.thresholds.scratch, 0);
    assert.equal(valid.thresholds.python, 300);
    assert.equal(valid.thresholds.excel, 280);
  }

  assert.equal(validateGameUnlockThresholds({ culture: -5 }).ok, false);
  assert.equal(validateGameUnlockThresholds({ culture: 12.5 }).ok, false);
  assert.equal(validateGameUnlockThresholds({ culture: 'abc' }).ok, false);
  assert.equal(validateGameUnlockThresholds({ culture: 999999 }).ok, false);
  assert.equal(validateGameUnlockThresholds(null).ok, false);
});

test('sanitizeGameUnlockThresholds falls back to defaults for bad values', () => {
  const sanitized = sanitizeGameUnlockThresholds({
    culture: 25,
    python: 'not-a-number',
    excel: -10,
    robotique: 60000,
  });
  assert.equal(sanitized.culture, 25);
  assert.equal(sanitized.python, 220);
  assert.equal(sanitized.excel, 0);
  assert.equal(sanitized.robotique, 50000);
  assert.equal(sanitized.cybersecurite, 400);
});
