import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ALL_GAME_ACTIVITIES } from './gamesCatalog';
import { GAME_CATEGORIES, GAME_LEVELS } from './gamesSessionLogic';
import {
  GAME_DIFFICULTIES,
  buildGameRound,
  computeGameRoundSummary,
  evaluateGameActivity,
  evaluatePasswordStrength,
  normalizeCodeAnswer,
} from './gamesLogic';

describe('gamesCatalog completeness', () => {
  it('contains 72 unique activities covering all 8 categories, 3 levels, and 3 difficulties', () => {
    assert.equal(ALL_GAME_ACTIVITIES.length, 72);
    const ids = new Set(ALL_GAME_ACTIVITIES.map((a) => a.id));
    assert.equal(ids.size, 72);

    for (const cat of GAME_CATEGORIES) {
      for (const level of GAME_LEVELS) {
        for (const diff of GAME_DIFFICULTIES) {
          const exact = ALL_GAME_ACTIVITIES.find(
            (a) => a.category === cat.id && a.level === level && a.difficulty === diff.id
          );
          assert.ok(
            exact,
            `Missing activity for category=${cat.id}, level=${level}, difficulty=${diff.id}`
          );
        }
      }
    }
  });

  it('builds a complete 3-activity round for every category, level, and difficulty', () => {
    for (const cat of GAME_CATEGORIES) {
      for (const level of GAME_LEVELS) {
        for (const diff of GAME_DIFFICULTIES) {
          const round = buildGameRound(ALL_GAME_ACTIVITIES, {
            category: cat.id,
            level,
            difficulty: diff.id,
          });
          assert.equal(round.length, 3);
          assert.equal(round[0].category, cat.id);
          assert.equal(round[0].level, level);
          assert.equal(round[0].difficulty, diff.id);
          const uniqueIds = new Set(round.map((r) => r.id));
          assert.equal(uniqueIds.size, 3);
        }
      }
    }
  });

  it('covers all 6 interactive mechanics including Scratch, Thymio, CSS preview, Excel formulas, and phishing', () => {
    const kinds = new Set(ALL_GAME_ACTIVITIES.map((a) => a.kind));
    assert.ok(kinds.has('mcq'));
    assert.ok(kinds.has('match'));
    assert.ok(kinds.has('order'));
    assert.ok(kinds.has('fill_code'));
    assert.ok(kinds.has('css_preview'));
    assert.ok(kinds.has('bug_spot'));
  });
});

describe('evaluateGameActivity across all 6 mechanics', () => {
  it('validates mcq answers correctly', () => {
    const item = ALL_GAME_ACTIVITIES.find((a) => a.kind === 'mcq')!;
    assert.equal(item.kind, 'mcq');
    assert.equal(evaluateGameActivity(item, { kind: 'mcq', selectedIndex: item.correctIndex }).correct, true);
    assert.equal(
      evaluateGameActivity(item, { kind: 'mcq', selectedIndex: (item.correctIndex + 1) % item.options.length }).correct,
      false
    );
  });

  it('validates match pair mappings correctly', () => {
    const item = ALL_GAME_ACTIVITIES.find((a) => a.kind === 'match')!;
    assert.equal(item.kind, 'match');
    const rightMap: Record<string, string> = {};
    for (const p of item.pairs) rightMap[p.id] = p.id;
    assert.equal(evaluateGameActivity(item, { kind: 'match', mapping: rightMap }).correct, true);

    const wrongMap = { ...rightMap, [item.pairs[0].id]: item.pairs[1].id };
    assert.equal(evaluateGameActivity(item, { kind: 'match', mapping: wrongMap }).correct, false);
  });

  it('validates order sequences (Scratch blocks / algorithms) correctly', () => {
    const item = ALL_GAME_ACTIVITIES.find((a) => a.kind === 'order' && a.category === 'scratch')!;
    assert.equal(item.kind, 'order');
    const rightOrder = item.correctOrder.map((s) => s.id);
    assert.equal(evaluateGameActivity(item, { kind: 'order', orderedIds: rightOrder }).correct, true);
    assert.equal(
      evaluateGameActivity(item, { kind: 'order', orderedIds: [...rightOrder].reverse() }).correct,
      false
    );
  });

  it('validates fill_code with case and whitespace tolerance', () => {
    const excel = ALL_GAME_ACTIVITIES.find((a) => a.id === 'xl-1a-m')!;
    assert.equal(excel.kind, 'fill_code');
    assert.equal(normalizeCodeAnswer(' = SOMME ( B2 : B4 ) '), '=somme(b2:b4)');
    assert.equal(
      evaluateGameActivity(excel, { kind: 'fill_code', text: ' = SOMME( B2:B4 ) ' }).correct,
      true
    );
    assert.equal(
      evaluateGameActivity(excel, { kind: 'fill_code', text: '=MOYENNE(B2:B4)' }).correct,
      false
    );
  });

  it('validates css_preview live challenges correctly', () => {
    const css = ALL_GAME_ACTIVITIES.find((a) => a.kind === 'css_preview')!;
    assert.equal(css.kind, 'css_preview');
    assert.equal(
      evaluateGameActivity(css, { kind: 'css_preview', choiceId: css.correctChoiceId }).correct,
      true
    );
    const wrong = css.choices.find((c) => c.id !== css.correctChoiceId)!;
    assert.equal(
      evaluateGameActivity(css, { kind: 'css_preview', choiceId: wrong.id }).correct,
      false
    );
  });

  it('validates bug_spot line detection correctly', () => {
    const bug = ALL_GAME_ACTIVITIES.find((a) => a.kind === 'bug_spot')!;
    assert.equal(bug.kind, 'bug_spot');
    assert.equal(
      evaluateGameActivity(bug, { kind: 'bug_spot', lineIndex: bug.correctLineIndex }).correct,
      true
    );
    assert.equal(
      evaluateGameActivity(bug, { kind: 'bug_spot', lineIndex: (bug.correctLineIndex + 1) % bug.lines.length }).correct,
      false
    );
  });
});

describe('evaluatePasswordStrength & computeGameRoundSummary', () => {
  it('scores weak vs strong passwords reliably', () => {
    assert.equal(evaluatePasswordStrength('').score, 0);
    assert.ok(evaluatePasswordStrength('123456').score <= 1);
    assert.equal(evaluatePasswordStrength('C0ll3g3!Info#26').score, 4);
    assert.equal(evaluatePasswordStrength('C0ll3g3!Info#26').label, 'Très fort');
  });

  it('summarizes round scores accurately', () => {
    const summary = computeGameRoundSummary([
      { activityId: 'a', correct: true },
      { activityId: 'b', correct: true },
      { activityId: 'c', correct: false },
    ]);
    assert.equal(summary.total, 3);
    assert.equal(summary.correctCount, 2);
    assert.equal(summary.wrongCount, 1);
    assert.equal(summary.percent, 67);
  });
});
