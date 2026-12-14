import { G } from './state.js';
import { red, fmt } from './util.js';

/*
 * Kartendefinitionen. Jede Karte: { n: Name, k: Art, c: Preis, d: Beschreibung (String oder fn(inst)) }
 *
 * rar: Seltenheit 0 gewöhnlich (Standard), 1 selten, 2 episch. Steuert Häufigkeit in Laden und Paket.
 *
 * Arten:
 *   Wertung, Kette, Geld  → Vorteilskarten, belegen Slots (cfg.slots), Reihenfolge zählt
 *   Regel, Ticket         → passiv, belegen keinen Slot, je Run nur einmal
 *   Power, Schalter       → Verbrauchskarten (cfg.cons), werden einmal eingesetzt
 *
 * Hooks der Vorteilskarten (geben bei Auslösung einen Text zurück, sonst false):
 *   card(x, card, inst, j)   pro gewerteter Karte
 *   stack(x, inst, j)        einmal pro Stapel
 *   end(x, inst, j)          am Ende der Wertung
 *   reacts(i, j) + react(x, inst, run)   reagiert, wenn Karte i auslöst (Kette)
 *   passive(x, inst)         bei jeder Auslösung einer anderen Karte, zählt nicht als Auslösung
 * x = Wertungskontext { chips, mult, n, cards, money, fires, dry }. Bei dry = true (Vorschau)
 * dürfen Karten keinen dauerhaften Zustand verändern.
 *
 * Verbrauchskarten: use = 'now' | 'col' | 'card', apply(ziel) → true bei Erfolg.
 */

const mirror = (ph) => (x, a, b, c) => {
  const j = ph === 'card' ? c : b;
  const q = G.S.perks[j + 1];
  if (!q || q.id === 'spiegel') return false;
  const f = D[q.id][ph];
  const r = f && (ph === 'card' ? f(x, a, q, j + 1) : f(x, q, j + 1));
  return r && 'kopiert: ' + r;
};

export const D = {
  // Vorteil: Wertung
  rot: { n: 'Rotlicht', k: 'Wertung', c: 4, d: 'Rote Karten: +5 Chips', card: (x, c) => red(c) && ((x.chips += 5), '+5 Chips') },
  schwarz: { n: 'Schattenspiel', k: 'Wertung', c: 4, d: 'Schwarze Karten: +5 Chips', card: (x, c) => !red(c) && ((x.chips += 5), '+5 Chips') },
  hof: { n: 'Hofstaat', k: 'Wertung', c: 5, d: 'Bube, Dame, König: +2 Mult', card: (x, c) => c.r > 10 && ((x.mult += 2), '+2 Mult') },
  ass: { n: 'Ass im Ärmel', k: 'Wertung', c: 6, rar: 1, d: 'Jedes Ass: ×1,5 Mult', card: (x, c) => c.r === 1 && ((x.mult *= 1.5), '×1,5 Mult') },
  gerade: { n: 'Gerade Linie', k: 'Wertung', c: 5, d: 'Gerade Zahlen (2–10): +1 Mult', card: (x, c) => c.r <= 10 && c.r % 2 === 0 && ((x.mult += 1), '+1 Mult') },
  ungerade: { n: 'Querkopf', k: 'Wertung', c: 4, d: 'Ungerade Zahlen (A–9): +6 Chips', card: (x, c) => c.r <= 9 && c.r % 2 === 1 && ((x.chips += 6), '+6 Chips') },
  lang: { n: 'Lange Leitung', k: 'Wertung', c: 6, rar: 1, d: '+2 Mult pro Karte ab der 5. im Stapel', stack: (x) => x.n >= 5 && ((x.mult += 2 * (x.n - 4)), `+${2 * (x.n - 4)} Mult`) },
  koenig: { n: 'Königsweg', k: 'Wertung', c: 6, rar: 1, d: 'Stapel beginnt mit einem König: ×2 Mult', stack: (x) => x.cards[0].r === 13 && ((x.mult *= 2), '×2 Mult') },
  kurz: { n: 'Kurz & knapp', k: 'Wertung', c: 3, d: 'Stapel mit 1–3 Karten: +30 Chips', stack: (x) => x.n <= 3 && ((x.chips += 30), '+30 Chips') },
  wachstum: {
    n: 'Efeu', k: 'Wertung', c: 7, rar: 1,
    d: (p) => `Wächst um +1 Mult bei jedem Stapel ab 5 Karten (aktuell +${p.st.v || 0} Mult)`,
    stack: (x, p) => {
      const g = x.n >= 5;
      if (g && !x.dry) p.st.v = (p.st.v || 0) + 1;
      const v = (p.st.v || 0) + (g && x.dry ? 1 : 0);
      return v > 0 && ((x.mult += v), `+${v} Mult`);
    },
  },
  lotto: { n: 'Lotterie', k: 'Wertung', c: 5, d: 'Jede Wertung: 1 zu 4 Chance auf ×3 Mult', stack: (x) => !x.dry && G.rng() < 0.25 && ((x.mult *= 3), '×3 Mult') },
  // Vorteil: Geld
  spar: { n: 'Sparschwein', k: 'Geld', c: 4, d: 'Jede Wertung: +2 €', stack: (x) => ((x.money += 2), '+2 €') },
  karo: { n: 'Goldader', k: 'Geld', c: 4, d: 'Jede ♦-Karte: +1 €', card: (x, c) => c.s === 2 && ((x.money += 1), '+1 €') },
  // Vorteil: Kette
  domino: { n: 'Domino', k: 'Kette', c: 4, d: 'Löst die Karte links daneben aus: +8 Chips', reacts: (i, j) => i === j - 1, react: (x) => ((x.chips += 8), '+8 Chips') },
  echo: { n: 'Echo', k: 'Kette', c: 7, rar: 1, d: 'Löst die Karte links daneben aus, wird ihr Effekt wiederholt', reacts: (i, j) => i === j - 1, react: (x, p, run) => { const r = run(); return r && 'wiederholt ' + r; } },
  funke: { n: 'Rückfunke', k: 'Kette', c: 5, d: 'Löst die Karte rechts daneben aus: +1 Mult', reacts: (i, j) => i === j + 1, react: (x) => ((x.mult += 1), '+1 Mult') },
  spiegel: { n: 'Spiegel', k: 'Kette', c: 8, rar: 2, d: 'Kopiert den Effekt der Karte rechts daneben', card: mirror('card'), stack: mirror('stack'), end: mirror('end') },
  verst: { n: 'Verstärker', k: 'Kette', c: 7, rar: 1, d: 'Jede Auslösung einer anderen Karte: +0,3 Mult', passive: (x) => ((x.mult += 0.3), '+0,3 Mult') },
  ketten: {
    n: 'Kettenreaktion', k: 'Kette', c: 8, rar: 2, d: 'Am Ende: ×(1 + 0,1 pro Auslösung in dieser Wertung)',
    end: (x) => { if (!x.fires) return false; const f = 1 + 0.1 * x.fires; x.mult *= f; return `×${fmt(f)} Mult`; },
  },
  // Regelkarten
  r_farbe: { n: 'Farbenblind', k: 'Regel', c: 6, d: 'Gleiche Farben dürfen aufeinander' },
  r_trepp: { n: 'Treppauf', k: 'Regel', c: 7, rar: 1, d: 'Karten dürfen auch aufsteigend angelegt werden' },
  r_ass: { n: 'Assenturm', k: 'Regel', c: 4, d: 'Asse dürfen auf Asse' },
  r_frei: { n: 'Freier Platz', k: 'Regel', c: 5, d: 'Jede Karte darf auf eine leere Spalte' },
  r_zug: { n: 'Extrarunde', k: 'Regel', c: 8, rar: 2, d: '+1 Wertung pro Runde' },
  r_stock: { n: 'Nachschub', k: 'Regel', c: 4, d: 'Der Nachziehstapel darf beliebig oft durchlaufen werden' },
  r_laden: { n: 'Großer Laden', k: 'Regel', c: 5, d: 'Der Laden zeigt eine Karte mehr' },
  // Tickets
  t_zins: { n: 'Zinsticket', k: 'Ticket', c: 5, d: 'Zinsen bis 10 € statt 5 €' },
  t_treue: { n: 'Treueticket', k: 'Ticket', c: 4, d: 'Zu Rundenbeginn: +2 €' },
  t_rabatt: { n: 'Rabattmarke', k: 'Ticket', c: 4, d: 'Neu würfeln kostet 2 € weniger' },
  t_fach: { n: 'Zweites Fach', k: 'Ticket', c: 5, d: '+1 Haltefach' },
  t_boss: { n: 'Königsticket', k: 'Ticket', c: 6, rar: 1, d: 'In Boss-Runden: +1 Wertung' },
  // Power
  c_joker: { n: 'Joker', k: 'Power', c: 4, use: 'col', d: 'Virtuelle Karte auf eine Spalte legen. Passt überall, gibt 0 Chips, zählt aber für den Mult.', apply: (ci) => (G.S.cols[ci].push({ r: 0, s: -1, up: true, wild: true }), true) },
  c_auf: { n: 'Röntgenblick', k: 'Power', c: 3, use: 'col', d: 'Deckt alle verdeckten Karten einer Spalte auf', apply: (ci) => { let n = 0; G.S.cols[ci].forEach((c) => { if (!c.up) { c.up = true; n++; } }); return n > 0; } },
  c_zug: { n: 'Nachspielzeit', k: 'Power', c: 5, rar: 1, use: 'now', d: '+1 Wertung in dieser Runde', apply: () => (G.S.w++, true) },
  c_geld: { n: 'Dividende', k: 'Power', c: 3, use: 'now', d: '+2 € pro Vorteilskarte', apply: () => ((G.S.money += 2 * G.S.perks.length), true) },
  // Schalter
  s_up: { n: 'Schalter: Wert hoch', k: 'Schalter', c: 3, use: 'card', d: 'Eine aufgedeckte Karte um 1 erhöhen', apply: (c) => c.r < 13 && (c.r++, true) },
  s_down: { n: 'Schalter: Wert runter', k: 'Schalter', c: 3, use: 'card', d: 'Eine aufgedeckte Karte um 1 senken', apply: (c) => c.r > 1 && (c.r--, true) },
  s_farbe: { n: 'Schalter: Farbe', k: 'Schalter', c: 3, use: 'card', d: 'Tauscht Rot und Schwarz (♠↔♥, ♣↔♦)', apply: (c) => ((c.s = [1, 0, 3, 2][c.s]), true) },
};

export const SLOT = ['Wertung', 'Kette', 'Geld'];
export const CONS = ['Power', 'Schalter'];
export const PASS = ['Regel', 'Ticket'];
export const RARITY = ['Gewöhnlich', 'Selten', 'Episch'];
export const rarity = (id) => D[id].rar || 0;
export const kindOf = (id) => D[id].k;
export const isSlot = (id) => SLOT.includes(kindOf(id));
export const isCons = (id) => CONS.includes(kindOf(id));
/** Beschreibung einer Karteninstanz ({ id, st }) oder Id-Hülle ({ id }). */
export const desc = (p) => {
  const d = D[p.id].d;
  // Geschützte Leerzeichen, damit „5 €“ nie umbricht
  return (typeof d === 'function' ? d({ st: {}, ...p }) : d).replace(/ €/g, '\u00a0€');
};
