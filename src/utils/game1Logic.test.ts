import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HARDWARE_PARTS,
  HARDWARE_SLOTS,
  computeGame1FinalScore,
  computePathLatencyMs,
  evaluateHardwareSlotAttempt,
  evaluateNetworkStep,
  getNetworkLabConfig,
} from './game1Logic';

test('Game 1 defines 5 core PC hardware components and matching isometric motherboard slots', () => {
  assert.deepEqual(
    HARDWARE_PARTS.map((p) => p.id).sort(),
    ['cpu', 'gpu', 'psu', 'ram', 'ssd']
  );
  assert.deepEqual(
    HARDWARE_SLOTS.map((s) => s.id).sort(),
    ['cpu', 'gpu', 'psu', 'ram', 'ssd']
  );
});

test('Phase A wrong slot triggers sparks, thermal spike, and clear diagnostic tooltip', () => {
  const err = evaluateHardwareSlotAttempt({
    partId: 'ram',
    slotId: 'cpu',
    installedParts: [],
    level: '1APIC',
  });
  assert.equal(err.ok, false);
  assert.equal(err.spark, true);
  assert.ok(err.tempDelta > 0);
  assert.ok(err.stabilityDelta < 0);
  assert.ok(err.diagnostic.length > 15);

  const err3 = evaluateHardwareSlotAttempt({
    partId: 'ram',
    slotId: 'cpu',
    installedParts: [],
    level: '3APIC',
  });
  assert.ok(err3.tempDelta > err.tempDelta, '3APIC should penalize thermal mistakes harder');
});

test('Phase A correct slot snaps component cleanly with no spark and cooling feedback', () => {
  const ok = evaluateHardwareSlotAttempt({
    partId: 'cpu',
    slotId: 'cpu',
    installedParts: [],
    level: '2APIC',
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.spark, false);
  assert.ok(ok.tempDelta <= 0);
  assert.ok(ok.diagnostic.length > 10);

  // 3APIC warns gently when installing GPU before PSU
  const warn = evaluateHardwareSlotAttempt({
    partId: 'gpu',
    slotId: 'gpu',
    installedParts: ['cpu'],
    level: '3APIC',
  });
  assert.equal(warn.ok, true);
  assert.match(warn.title, /PSU/i);
});

test('Phase B routing prevents loops, blocks broken nodes, and computes exact latency', () => {
  const cfg1 = getNetworkLabConfig('1APIC');
  const s1 = evaluateNetworkStep(cfg1, ['pc'], 'sw');
  assert.equal(s1.accepted, true);
  assert.equal(s1.latencyAdded, 2);

  const loop = evaluateNetworkStep(cfg1, ['pc', 'sw'], 'pc');
  assert.equal(loop.accepted, false);

  const fullPath = ['pc', 'sw', 'rt', 'web'];
  assert.equal(computePathLatencyMs(cfg1, fullPath), cfg1.optimalLatencyMs);

  const cfg3 = getNetworkLabConfig('3APIC');
  const broken = evaluateNetworkStep(cfg3, ['pc', 'sw'], 'bad');
  assert.equal(broken.accepted, false);
  assert.equal(broken.brokenNode, true);

  const optimal3 = ['pc', 'sw', 'isp2', 'dns', 'web'];
  assert.equal(computePathLatencyMs(cfg3, optimal3), cfg3.optimalLatencyMs);
});

test('Game 1 scoring rewards zero mistakes, optimal latency, matches, and malware defense', () => {
  const perfect = computeGame1FinalScore({
    hardwareMistakes: 0,
    routeLatencyMs: 23,
    optimalLatencyMs: 23,
    correctMatches: 4,
    totalMatches: 4,
    malwareCleared: 4,
    totalMalware: 4,
    stabilityPercent: 95,
  });
  assert.equal(perfect.percent, 100);
  assert.equal(perfect.stars, 3);

  const sloppy = computeGame1FinalScore({
    hardwareMistakes: 4,
    routeLatencyMs: 55,
    optimalLatencyMs: 23,
    correctMatches: 1,
    totalMatches: 4,
    malwareCleared: 1,
    totalMalware: 4,
    stabilityPercent: 30,
  });
  assert.ok(sloppy.percent < 65);
  assert.equal(sloppy.stars, 1);
});
