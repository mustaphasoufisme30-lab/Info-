import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  SCRATCH_PUZZLE_LEVELS,
  computeGame3FinalScore,
  getScratchPuzzlesForLevel,
  runScratchProgram,
  type ProgramBlockInstance,
  type ScratchBlockType,
} from './game3Logic';

function toProgram(types: ScratchBlockType[]): ProgramBlockInstance[] {
  return types.map((type, idx) => ({ uid: `b-${idx}`, type }));
}

describe('Game 3 (Défis Scratch) logic', () => {
  it('defines 2 progressive Scratch puzzles for each level (1APIC, 2APIC, 3APIC)', () => {
    assert.equal(SCRATCH_PUZZLE_LEVELS.length, 6);
    for (const lvl of ['1APIC', '2APIC', '3APIC'] as const) {
      assert.equal(getScratchPuzzlesForLevel(lvl).length, 2);
    }
  });

  it('every puzzle reference solution wins cleanly and collects all coins', () => {
    for (const puzzle of SCRATCH_PUZZLE_LEVELS) {
      const snaps = runScratchProgram(puzzle, toProgram(puzzle.solution));
      const last = snaps[snaps.length - 1];
      assert.equal(
        last.status,
        'won',
        `Solution failed for ${puzzle.id}: status=${last.status}, msg=${last.message}`
      );
      assert.equal(
        last.coinsCollected.length,
        puzzle.coins.length,
        `Solution missed coins for ${puzzle.id}: ${last.coinsCollected.length}/${puzzle.coins.length}`
      );
    }
  });

  it('blocks closed gate until broadcast [Ouvrir] is executed', () => {
    const gatePuzzle = SCRATCH_PUZZLE_LEVELS.find((p) => p.id === 'scr-2a-sensor')!;
    const failSnaps = runScratchProgram(
      gatePuzzle,
      toProgram(['repeat_3', 'if_obstacle_turn_right', 'move'])
    );
    assert.equal(failSnaps[failSnaps.length - 1].status, 'hit_gate');
  });

  it('triggers infinite-loop guardrail when exceeding 80 execution steps', () => {
    const openPuzzle = {
      ...SCRATCH_PUZZLE_LEVELS[0],
      cols: 100,
      walls: [],
      goal: { x: 99, y: 3 },
    };
    const huge = Array.from({ length: 25 }, () => 'repeat_4' as const);
    const snaps = runScratchProgram(openPuzzle, toProgram(huge));
    assert.equal(snaps[snaps.length - 1].status, 'loop_guard');
  });

  it('computes final Game 3 score and stars accurately', () => {
    const res = computeGame3FinalScore({
      puzzleResults: [
        { won: true, coinsAll: true, optimal: true },
        { won: true, coinsAll: true, optimal: true },
      ],
      totalPuzzles: 2,
    });
    assert.equal(res.percent, 100);
    assert.equal(res.stars, 3);
    assert.equal(res.wonCount, 2);
  });
});
