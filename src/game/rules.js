import { G } from './state.js';
import { red } from './util.js';

/** Besitzt der Run diese Regel-, Ticket- oder Vorteilskarte? */
export const has = (id) => G.S.rules.includes(id) || G.S.perks.some((p) => p.id === id);
/** Wie oft liegt eine Regel-/Ticketkarte vor (Tickets sind einmalig, also 0 oder 1). */
export const count = (id) => G.S.rules.filter((r) => r === id).length;

/** Darf `up` auf `low` gelegt werden? Berücksichtigt Joker, Regelkarten und Boss-Fluch "Umgekehrt". */
export function canOn(low, up) {
  if (low.wild || up.wild) return true;
  if (has('r_ass') && low.r === 1 && up.r === 1) return true;
  const colorOk = has('r_farbe') || red(low) !== red(up);
  const d = up.r - low.r;
  const rankOk = has('r_trepp') ? Math.abs(d) === 1 : G.S.boss?.id === 'rev' ? d === 1 : d === -1;
  return colorOk && rankOk;
}

/** Darf diese Karte auf eine leere Spalte? Standard: nur Könige (im Fluch "Umgekehrt": Asse). */
export const emptyOk = (c) =>
  c.wild || has('r_frei') || (G.S.boss?.id === 'rev' ? c.r === 1 : c.r === 13);

/** Spalten, auf die eine Folge mit unterster Karte `card` passt (ohne die Herkunftsspalte `from`). */
export const targets = (card, from = -1) =>
  G.S.cols.flatMap((col, i) => (i !== from && (col.length ? canOn(col[col.length - 1], card) : emptyOk(card)) ? [i] : []));

/** Ist die Folge ab Index i bis zum Spaltenende aufgedeckt und gültig gestapelt? */
export function runOk(col, i) {
  for (let k = i; k < col.length; k++) {
    if (!col[k].up) return false;
    if (k > i && !canOn(col[k - 1], col[k])) return false;
  }
  return true;
}

/** Wie oft der Nachziehstapel neu durchlaufen werden darf. */
export const maxPasses = () => (has('r_stock') ? Infinity : G.S.boss?.id === 'einbahn' ? 0 : 2);

/** Oberste Karte einer Spalte aufdecken, falls verdeckt. Gibt true zurück, wenn etwas aufgedeckt wurde. */
export const flip = (col) => {
  const t = col[col.length - 1];
  if (!t || t.up) return false;
  t.up = true;
  return true;
};

/** Chips einer Karte: Ass 11, Bildkarten 10, Joker 0; die Flüche "Kopfsteuer" und "Rotsperre" setzen Bildkarten bzw. rote Karten auf 0. */
export const chipVal = (c) =>
  c.wild ? 0 : G.S.boss?.id === 'kopf' && c.r > 10 ? 0 : G.S.boss?.id === 'rot' && red(c) ? 0 : c.r === 1 ? 11 : Math.min(c.r, 10);
