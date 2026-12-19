/**
 * Lightweight Web Audio API sound FX helper for Game 1.
 * Completely safe in SSR, headless browsers, and when muted.
 */

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtor) return null;
  if (!audioCtx) {
    try {
      audioCtx = new AudioCtor();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  durationSec: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.08,
  endFreq?: number
) {
  const ctx = getCtx();
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), ctx.currentTime + durationSec);
    }
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(gainPeak, ctx.currentTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationSec + 0.02);
  } catch {
    // Audio silently skipped if blocked by autoplay policy
  }
}

export function playSlotSuccessFx(muted: boolean) {
  if (muted) return;
  playTone(523.25, 0.12, 'triangle', 0.08, 783.99);
}

export function playSparkErrorFx(muted: boolean) {
  if (muted) return;
  playTone(180, 0.18, 'sawtooth', 0.07, 65);
}

export function playPacketHopFx(muted: boolean) {
  if (muted) return;
  playTone(440, 0.08, 'sine', 0.06, 660);
}

export function playMalwareAlertFx(muted: boolean) {
  if (muted) return;
  playTone(320, 0.14, 'square', 0.04, 240);
}

export function playMalwareClearedFx(muted: boolean) {
  if (muted) return;
  playTone(620, 0.1, 'triangle', 0.07, 930);
}

export function playVictoryFx(muted: boolean) {
  if (muted) return;
  playTone(523.25, 0.14, 'triangle', 0.08);
  window.setTimeout(() => playTone(659.25, 0.14, 'triangle', 0.08), 110);
  window.setTimeout(() => playTone(783.99, 0.24, 'triangle', 0.09), 220);
}
