import { cfg } from '../storage.js';

// Kartenbewegung: Positionen vor und nach dem Rendern vergleichen und die Differenz per
// transform abspielen. Keine View Transitions, weil der Tisch dabei nicht antippbar wäre.
const $ = (s) => document.querySelector(s);
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE = 'cubic-bezier(.2,.8,.3,1)';

/** Positionen aller offenen Karten. Eine gezogene Karte liegt zuletzt im DOM und gewinnt. */
export function positions() {
  const m = new Map();
  if (!calm()) document.querySelectorAll('.cd[data-k]').forEach((el) => m.set(el.dataset.k, el.getBoundingClientRect()));
  return m;
}

const slide = (el, from, opt) => {
  const r = el.getBoundingClientRect();
  const dx = from.left - r.left, dy = from.top - r.top;
  if (Math.hypot(dx, dy) < 4) return;
  el.animate([{ transform: `translate(${dx}px,${dy}px)`, zIndex: 4 }, { transform: 'none', zIndex: 4 }], { duration: 200, easing: EASE, ...opt });
};

/** how: 'deal' = vom Stapel austeilen, 'draw' = neue Karte auf die Ablage, sonst gleiten/aufdecken. */
export function animateBoard(before, how) {
  if (calm()) return;
  const stock = $('#piles [data-stock]')?.getBoundingClientRect();
  if (how === 'deal') {
    document.querySelectorAll('#cols .cd:not(.slot)').forEach((el, i) => slide(el, stock, { duration: 320, delay: i * 16, fill: 'backwards' }));
    return;
  }
  if (!before.size) return;
  document.querySelectorAll('.table .cd[data-k]').forEach((el) => {
    const from = before.get(el.dataset.k);
    if (from) slide(el, from);
    else if ('w' in el.dataset) { if (how === 'draw') slide(el, stock); }
    else if ('c' in el.dataset) el.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: 180, easing: EASE });
  });
}

/** Gewertete Karten fliegen zum Punktestand. Löst auf, sobald die letzte angekommen ist. */
export function flyToScore(els) {
  if (calm() || !cfg.speed || !els.length) return Promise.resolve();
  const to = $('#hScore').getBoundingClientRect();
  const runs = els.map((el, i) => {
    const r = el.getBoundingClientRect(), c = el.cloneNode(true);
    c.classList.remove('sel');
    c.classList.add('fly');
    c.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px`;
    document.body.append(c);
    el.style.visibility = 'hidden';
    const dx = to.left + to.width / 2 - r.left - r.width / 2, dy = to.top + to.height / 2 - r.top - r.height / 2;
    const a = c.animate(
      [{ transform: 'none' }, { transform: `translate(${dx}px,${dy}px) scale(.25) rotate(-14deg)`, opacity: 0.6 }],
      { duration: 380, delay: i * Math.min(28, 200 / els.length), easing: 'cubic-bezier(.5,0,.8,.6)', fill: 'both' },
    );
    return a.finished.catch(() => {}).then(() => c.remove());
  });
  return Promise.all(runs);
}

export function bump(el) {
  if (!calm()) el.animate([{ transform: 'none' }, { transform: 'scale(1.06)' }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
}
