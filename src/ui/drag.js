import { G } from '../game/state.js';
import { runOk } from '../game/rules.js';
import { hint, render, markTargets, tryMove, park } from './board.js';

const $ = (s) => document.querySelector(s);
const START_PX = 6; // darunter bleibt es ein Tipp
let d = null; // { id, x, y, box, sel, els, ghost }
let swallow = false;

/** Welche Auswahl gehört zu diesem Element? null, wenn es nicht ziehbar ist. */
function source(el) {
  const S = G.S;
  const card = el.closest('.cd.mov');
  if (!card) return null;
  if ('w' in card.dataset) return { sel: { src: 'w' }, els: [card] };
  if ('h' in card.dataset) return { sel: { src: 'h', k: +card.dataset.h }, els: [card] };
  const c = +card.dataset.c, i = +card.dataset.i;
  if (!runOk(S.cols[c], i)) return null;
  return { sel: { src: 'c', c, i }, els: [...card.parentElement.children].slice(i) };
}

function down(e) {
  const S = G.S;
  if (d || e.button !== 0 || !e.isPrimary || !S || S.busy || S.first || S.arm !== null) return;
  const src = source(e.target);
  if (src) d = { ...src, id: e.pointerId, x: e.clientX, y: e.clientY, box: e.currentTarget, ghost: null };
}

function start() {
  G.S.sel = d.sel;
  // Erst jetzt einfangen: früher würde der Klick eines einfachen Tipps den Container treffen.
  // Der Container bleibt beim Rendern stehen, die Karten darin nicht.
  try { d.box.setPointerCapture(d.id); } catch (err) { /* Zeiger schon weg */ }
  const r0 = d.els[0].getBoundingClientRect();
  const g = document.createElement('div');
  g.className = 'ghost-stack';
  g.setAttribute('aria-hidden', 'true');
  g.style.cssText = `left:${r0.left}px;top:${r0.top}px;width:${r0.width}px`;
  for (const el of d.els) {
    const c = el.cloneNode(true);
    c.classList.remove('sel');
    c.style.top = `${parseFloat(el.style.top) - parseFloat(d.els[0].style.top)}px`;
    g.append(c);
    el.classList.add('lifted');
  }
  document.body.append(g);
  d.ghost = g;
  markTargets();
}

function move(e) {
  if (!d || e.pointerId !== d.id) return;
  const dx = e.clientX - d.x, dy = e.clientY - d.y;
  if (!d.ghost) {
    if (Math.hypot(dx, dy) < START_PX) return;
    start();
  }
  d.ghost.style.transform = `translate(${dx}px,${dy}px)`;
}

const inX = (r, x) => x >= r.left - 3 && x <= r.right + 3;

function drop(x, y) {
  const S = G.S;
  for (const el of document.querySelectorAll('#piles .pile')) {
    const r = el.getBoundingClientRect();
    if (!inX(r, x) || y < r.top || y > r.bottom) continue;
    const h = el.querySelector('[data-h]');
    if (h && S.hold[+h.dataset.h] === null) { park(+h.dataset.h); return; }
  }
  // Spalten gelten auch unterhalb ihrer letzten Karte als Ziel.
  if (y >= $('#cols').getBoundingClientRect().top) {
    const col = [...document.querySelectorAll('#cols .col')].findIndex((el) => inX(el.getBoundingClientRect(), x));
    if (col >= 0 && !(S.sel.src === 'c' && S.sel.c === col)) { tryMove(col); return; }
  }
  S.sel = null;
  hint('');
  render();
}

function finish(e, cancelled) {
  if (!d || e.pointerId !== d.id) return;
  const { ghost } = d;
  d = null;
  if (!ghost) return;
  if (cancelled) { G.S.sel = null; render(); ghost.remove(); return; }
  // Den Klick, der auf das Loslassen folgt, nicht als Tipp werten.
  swallow = true;
  setTimeout(() => (swallow = false), 50);
  drop(e.clientX, e.clientY); // Geist noch im DOM: von dort gleitet die Karte weiter
  ghost.remove();
}

/** Läuft gerade ein Ziehvorgang? Dann darf nicht neu gerendert werden. */
export const dragging = () => !!d?.ghost;

export function initDrag() {
  $('#piles').addEventListener('pointerdown', down);
  $('#cols').addEventListener('pointerdown', down);
  document.addEventListener('pointermove', move);
  document.addEventListener('pointerup', (e) => finish(e, false));
  document.addEventListener('pointercancel', (e) => finish(e, true));
  document.addEventListener('click', (e) => {
    if (!swallow) return;
    swallow = false;
    e.stopPropagation();
  }, true);
}
