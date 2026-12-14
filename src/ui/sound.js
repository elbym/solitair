import { cfg } from '../storage.js';

// Kurze Töne per Web Audio, ohne Audiodateien. Standardmäßig aus (cfg.sound).
let ctx = null;
const SCALE = [0, 2, 4, 7, 9]; // Pentatonik: klingt in jeder Reihenfolge stimmig

/** Muss aus einem Tipp heraus aufgerufen werden, sonst bleibt Safari stumm. */
export function unlock() {
  if (!cfg.sound) return;
  try {
    ctx ??= new AudioContext();
    ctx.resume();
  } catch (e) {
    ctx = null; // ohne Ton weiterspielen
  }
}

/** Ton der Stufe n: je länger die Kette, desto höher (begrenzt auf drei Oktaven). */
export function tone(n, dur = 0.12) {
  if (!cfg.sound || !ctx) return;
  const k = Math.min(n, 14), t = ctx.currentTime;
  const osc = ctx.createOscillator(), vol = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.value = 262 * 2 ** (Math.floor(k / 5) + SCALE[k % 5] / 12);
  vol.gain.setValueAtTime(0.12, t);
  vol.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(vol).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur);
}
