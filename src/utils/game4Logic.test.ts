import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PYTHON_MISSIONS,
  computeGame4FinalScore,
  getPythonMissionsForLevel,
  runPythonMission,
} from './game4Logic';

describe('Game 4 (Défis Python) logic', () => {
  it('defines 2 progressive Python rover missions for each level (1APIC, 2APIC, 3APIC)', () => {
    assert.equal(PYTHON_MISSIONS.length, 6);
    for (const lvl of ['1APIC', '2APIC', '3APIC'] as const) {
      assert.equal(getPythonMissionsForLevel(lvl).length, 2);
    }
  });

  it('every mission reference solution wins cleanly with battery > 0 and all turrets disarmed', () => {
    for (const m of PYTHON_MISSIONS) {
      const res = runPythonMission(m, m.solution);
      assert.equal(res.ok, true, `Solution errored on ${m.id}: ${res.error?.message}`);
      assert.equal(
        res.finalStatus,
        'won',
        `Solution did not win on ${m.id}: status=${res.finalStatus}, msg=${res.finalMessage}`
      );
      assert.ok(res.batteryLeft >= 1, `Battery depleted on ${m.id}`);
      assert.equal(
        res.turretsDisarmed,
        m.turrets.length,
        `Turrets left active on ${m.id}: ${res.turretsDisarmed}/${m.turrets.length}`
      );
    }
  });

  it('translates common Python syntax mistakes into clear French messages', () => {
    const m = PYTHON_MISSIONS[0];

    const noColon = runPythonMission(m, 'if batterie > 2\n    avancer(1)');
    assert.equal(noColon.ok, false);
    assert.match(noColon.error!.message, /deux-points/);

    const assignInIf = runPythonMission(m, 'if batterie = 2:\n    avancer(1)');
    assert.equal(assignInIf.ok, false);
    assert.match(assignInIf.error!.message, /==/);

    const unknownVar = runPythonMission(m, 'avancer(inconnue)');
    assert.equal(unknownVar.ok, false);
    assert.match(unknownVar.error!.message, /Variable inconnue/);

    const divZero = runPythonMission(m, 'x = 10 / 0');
    assert.equal(divZero.ok, false);
    assert.match(divZero.error!.message, /zéro/i);
  });

  it('protects against infinite while loops safely', () => {
    const m = PYTHON_MISSIONS[0];
    const inf = runPythonMission(m, 'x = 0\nwhile x < 10:\n    y = 1');
    assert.equal(inf.ok, false);
    assert.match(inf.error!.message, /boucle infinie/i);
  });

  it('evaluates f-strings, lists, len(), and append() inside trace snapshots', () => {
    const m = PYTHON_MISSIONS[0];
    const res = runPythonMission(
      m,
      'ordres = ["avancer"]\nordres.append("tourner")\nprint(f"Total: {len(ordres)}")\navancer(4)\ntourner_droite()\navancer(1)'
    );
    assert.equal(res.finalStatus, 'won');
    assert.ok(res.prints.includes('Total: 2'));
    assert.ok(res.snapshots.length >= 4);
  });

  it('computes Game 4 final score and stars accurately', () => {
    const s = computeGame4FinalScore({
      results: [
        { won: true, batteryLeft: 3, usedPrint: true },
        { won: true, batteryLeft: 2, usedPrint: true },
      ],
      totalMissions: 2,
    });
    assert.equal(s.percent, 100);
    assert.equal(s.stars, 3);
    assert.equal(s.wonCount, 2);
  });
});
