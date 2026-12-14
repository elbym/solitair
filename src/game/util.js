import { G } from './state.js';

export const SU = ['♠', '♥', '♦', '♣'];
export const RK = ['★', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'B', 'D', 'K'];

/** Rot sind ♥ (1) und ♦ (2). Joker haben s = -1 und gelten als nicht rot. */
export const red = (c) => c.s === 1 || c.s === 2;
export const fmt = (v) => (Math.round(v * 100) / 100).toLocaleString('de-DE');
export const de = (n) => n.toLocaleString('de-DE');
export const lab = (c) => (c.wild ? 'Joker' : RK[c.r] + SU[c.s]);

/** Lokales Datum als YYYY-MM-DD (nicht toISOString, das wäre UTC). */
export const today = () => new Date().toLocaleDateString('sv');

/** Deterministischer Generator (mulberry32 mit String-Hash) für den Tagesmodus. `state` setzt einen gespeicherten Stand fort. */
export function seeded(str, state) {
  let h = 1779033703;
  for (const ch of str) h = Math.imul(h ^ ch.charCodeAt(0), 3432918353);
  let a = state ?? h >>> 0;
  const f = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.state = () => a;
  return f;
}

/** Fisher-Yates in place, nutzt G.rng. */
export function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(G.rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
