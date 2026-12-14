import { G } from './state.js';
import { D } from './cards.js';
import { chipVal } from './rules.js';
import { lab } from './util.js';

/** Obergrenze für Auslösungen pro Wertung: Schutz vor Endlosketten. */
export const MAX_TRIGGERS = 600;

/**
 * Wertet einen Stapel aus. Punkte = floor(chips × mult), Grund-Mult = Kartenanzahl
 * (Fluch "Dämpfer": die Hälfte, aufgerundet).
 *
 * Ablauf: für jede Karte (Joker ausgenommen) alle card-Hooks links nach rechts,
 * dann alle stack-Hooks, dann alle end-Hooks.
 *
 * Kettenmodell: Jede primäre Auslösung startet eine Kaskade (Set mit Kartenindex).
 * Löst Karte i aus, bekommen alle passive-Karten ihren Bonus, und jede reaktive
 * Karte j mit reacts(i, j) feuert – aber höchstens einmal pro Kaskade. So bleiben
 * lange Domino-Reihen möglich, Schleifen aber endlich.
 *
 * @param {Array} cards  gewertete Karten (oben nach unten)
 * @param {boolean} dry  Vorschau: kein dauerhafter Zustand wird verändert
 * @returns {{x: object, steps: Array<{i:number,t:string,c:number,m:number}>}}
 *          steps dienen der Animation; i = Index der Vorteilskarte oder -1
 */
export function evaluate(cards, dry) {
  const S = G.S;
  const base = S.boss?.id === 'daempf' ? Math.ceil(cards.length / 2) : cards.length;
  const x = { chips: 0, mult: base, n: cards.length, cards, money: 0, fires: 0, dry };
  const steps = [];
  const P = S.perks;
  let guard = 0;
  const off = (j) => S.boss?.id === 'stumm' && j === 0;
  const snap = (i, t) => steps.push({ i, t, c: x.chips, m: x.mult });

  snap(-1, `${cards.length} Karten: Grund-Mult ${base}`);

  function fire(i, run, cas) {
    if (++guard > MAX_TRIGGERS || off(i)) return;
    const r = run();
    if (!r) return;
    x.fires++;
    snap(i, r);
    P.forEach((q, j) => {
      const d = D[q.id];
      if (j !== i && d.passive && !off(j)) {
        const t = d.passive(x, q);
        if (t) snap(j, t);
      }
    });
    P.forEach((q, j) => {
      const d = D[q.id];
      if (j === i || !d.reacts || cas.has(j) || off(j) || !d.reacts(i, j)) return;
      cas.add(j);
      fire(j, () => d.react(x, q, run), cas);
    });
  }

  for (const c of cards) {
    const v = chipVal(c);
    x.chips += v;
    snap(-1, `${lab(c)}: +${v} Chips`);
    if (!c.wild) P.forEach((q, j) => { const d = D[q.id]; if (d.card) fire(j, () => d.card(x, c, q, j), new Set([j])); });
  }
  P.forEach((q, j) => { const d = D[q.id]; if (d.stack) fire(j, () => d.stack(x, q, j), new Set([j])); });
  P.forEach((q, j) => { const d = D[q.id]; if (d.end) fire(j, () => d.end(x, q, j), new Set([j])); });

  x.total = Math.floor(x.chips * x.mult);
  return { x, steps };
}
