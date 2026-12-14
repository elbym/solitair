import { G } from '../game/state.js';
import { D, desc } from '../game/cards.js';
import { has, canOn, emptyOk, runOk, flip } from '../game/rules.js';
import { evaluate } from '../game/scoring.js';
import { settle } from '../game/run.js';
import { red, de, RK, SU } from '../game/util.js';
import { cfg } from '../storage.js';
import { play } from './anim.js';
import { show } from './modals.js';

const $ = (s) => document.querySelector(s);

export const hint = (t) => ($('#hint').textContent = t);

/* ---------- Anzeige ---------- */
export function render() {
  const S = G.S;
  if (!S) return;
  const pct = Math.min(100, (S.score / S.target) * 100);
  $('#hud').innerHTML = `<div><small>Runde</small><span class="num">${S.round}${S.boss ? ' 👑' : ''}</span></div>
  <div><small>Punkte</small><span class="num">${de(S.score)}</span><div class="bar"><i style="width:${pct}%"></i></div><small>Ziel ${de(S.target)}</small></div>
  <div><small>Wertungen</small><span class="num">${S.w}</span></div>
  <div><small>Geld</small><span class="num">${S.money} €</span></div>`;
  $('#bossBox').innerHTML = S.boss ? `<div class="boss"><b>Der König verflucht die Runde: ${S.boss.n}.</b> ${S.boss.d}</div>` : '';
  renderRail();
  renderBoard();
}

function pkHTML(p, j, attr) {
  const S = G.S, d = D[p.id];
  const off = S.boss?.id === 'stumm' && j === 0 && attr === 'p';
  const armed = attr === 'u' && S.arm === j;
  return `<div class="pk ${d.k}${off ? ' off' : ''}${armed ? ' armed' : ''}" data-${attr}="${j}" role="button" tabindex="0"><span class="k">${d.k}</span><b>${d.n}</b>${desc(p)}</div>`;
}

function renderRail() {
  const S = G.S;
  let h = '';
  const n = Math.max(cfg.slots, S.perks.length);
  for (let j = 0; j < n; j++) h += S.perks[j] ? pkHTML(S.perks[j], j, 'p') : '<div class="pk empty">frei</div>';
  $('#rail').innerHTML = h;
  $('#slotInfo').textContent = `${S.perks.length} / ${cfg.slots}`;
  h = '';
  const m = Math.max(cfg.cons, S.cons.length);
  for (let j = 0; j < m; j++) h += S.cons[j] ? pkHTML({ id: S.cons[j] }, j, 'u') : '<div class="pk empty">frei</div>';
  $('#cons').innerHTML = h;
  $('#consInfo').textContent = `${S.cons.length} / ${cfg.cons}`;
  $('#rules').innerHTML = S.rules
    .map((id, i) => `<button class="chip" data-ri="${i}">${D[id].k === 'Ticket' ? '🎟' : '📜'} ${D[id].n}</button>`)
    .join('');
}

function cardHTML(c, y, attrs, sel) {
  if (!c.up) return `<div class="cd down" style="top:${y}px" ${attrs}></div>`;
  if (c.wild) return `<div class="cd wild${sel ? ' sel' : ''}" style="top:${y}px" ${attrs}><span class="r">★</span><span class="s">★</span></div>`;
  return `<div class="cd${red(c) ? ' red' : ''}${sel ? ' sel' : ''}" style="top:${y}px" ${attrs}><span class="r">${RK[c.r]}<small>${SU[c.s]}</small></span><span class="s">${SU[c.s]}</span></div>`;
}

export function renderBoard() {
  const S = G.S;
  if (!S) return;
  const W = $('#cols').clientWidth || 700;
  const cw = (W - 36) / 7, ch = cw * 1.4, up = Math.max(17, cw * 0.36), dn = Math.max(7, cw * 0.14);
  const wtop = S.waste[S.waste.length - 1];
  const stockTxt = S.stock.length ? S.stock.length : S.passes < 2 || has('r_stock') ? '↺' : '–';
  let p = `<div class="pile" style="height:${ch}px"><div class="cd stock num" data-stock="1" style="top:0">${stockTxt}</div></div>
  <div class="pile" style="height:${ch}px">${wtop ? cardHTML(wtop, 0, 'data-w="1"', S.sel?.src === 'w') : '<div class="cd slot" style="top:0"></div>'}</div>`;
  S.hold.forEach((c, k) => {
    p += `<div class="pile" style="height:${ch}px">${c ? cardHTML(c, 0, `data-h="${k}"`, S.sel?.src === 'h' && S.sel.k === k) : `<div class="cd slot" style="top:0" data-h="${k}">Halte&shy;fach</div>`}</div>`;
  });
  p += `<div class="side" style="grid-column:span ${7 - 2 - S.hold.length}">Durchläufe: ${S.passes}/${has('r_stock') ? '∞' : 2}<br>Ziehen: Stapel links antippen. Verschieben: Karte, dann Ziel antippen.</div>`;
  $('#piles').innerHTML = p;
  $('#cols').innerHTML = S.cols
    .map((col, ci) => {
      let y = 0, h = '';
      if (!col.length) h = `<div class="cd slot" style="top:0" data-c="${ci}"></div>`;
      col.forEach((c, i) => {
        const s = S.sel?.src === 'c' && S.sel.c === ci && i >= S.sel.i;
        h += cardHTML(c, y, `data-c="${ci}" data-i="${i}"`, s);
        y += c.up ? up : dn;
      });
      const last = col.length ? y - (col[col.length - 1].up ? up : dn) : 0;
      return `<div class="col" style="height:${last + ch + 4}px" data-c="${ci}">${h}</div>`;
    })
    .join('');
  const b = $('#score');
  if (S.sel?.src === 'c' && !S.busy && S.w > 0 && !S.first) {
    const t = evaluate(S.cols[S.sel.c].slice(S.sel.i), true).x.total;
    b.disabled = false;
    b.textContent = `Werten ≈ ${de(t)}`;
  } else {
    b.disabled = true;
    b.textContent = 'Werten';
  }
}

/* ---------- Auswahl und Züge ---------- */
const peek = () => {
  const S = G.S;
  return S.sel.src === 'w' ? [S.waste[S.waste.length - 1]] : S.sel.src === 'h' ? [S.hold[S.sel.k]] : S.cols[S.sel.c].slice(S.sel.i);
};
function take() {
  const S = G.S;
  if (S.sel.src === 'w') S.waste.pop();
  else if (S.sel.src === 'h') S.hold[S.sel.k] = null;
  else {
    S.cols[S.sel.c].splice(S.sel.i);
    flip(S.cols[S.sel.c]);
  }
}
function tryMove(t) {
  const S = G.S, tc = S.cols[t], moving = peek(), top = tc[tc.length - 1];
  const ok = top ? canOn(top, moving[0]) : emptyOk(moving[0]);
  S.sel = ok ? S.sel : null;
  if (!ok) { hint('Passt dort nicht.'); render(); return; }
  take();
  tc.push(...moving);
  S.sel = null;
  hint('');
  render();
}

function onPiles(e) {
  const S = G.S;
  if (!S || S.busy || S.first) return;
  if (e.target.closest('[data-stock]')) {
    if (S.stock.length) { const c = S.stock.pop(); c.up = true; S.waste.push(c); }
    else if (S.waste.length && (S.passes < 2 || has('r_stock'))) { S.stock = S.waste.reverse().map((c) => ((c.up = false), c)); S.waste = []; S.passes++; }
    else hint('Der Nachziehstapel ist aufgebraucht.');
    S.sel = null;
    render();
    return;
  }
  if (e.target.closest('[data-w]')) {
    S.sel = S.sel?.src === 'w' ? null : { src: 'w' };
    render();
    hint(S.sel ? 'Jetzt Spalte oder Haltefach antippen.' : '');
    return;
  }
  const h = e.target.closest('[data-h]');
  if (!h) return;
  const k = +h.dataset.h;
  if (S.sel && !S.hold[k]) {
    const m = peek();
    if (m.length !== 1) { hint('Ins Haltefach passt nur eine einzelne Karte.'); return; }
    take();
    S.hold[k] = m[0];
    S.sel = null;
    hint('Karte im Haltefach geparkt.');
    render();
    return;
  }
  if (S.hold[k]) {
    S.sel = S.sel?.src === 'h' && S.sel.k === k ? null : { src: 'h', k };
    hint(S.sel ? 'Jetzt die Zielspalte antippen.' : '');
    render();
  }
}

function onCols(e) {
  const S = G.S;
  if (!S || S.busy || S.first) return;
  const el = e.target.closest('[data-c]');
  if (!el) return;
  const ci = +el.dataset.c, i = el.dataset.i !== undefined ? +el.dataset.i : null, col = S.cols[ci];
  if (S.arm !== null) { useOn(ci, i); return; }
  if (S.sel && !(S.sel.src === 'c' && S.sel.c === ci)) { tryMove(ci); return; }
  if (i !== null && col[i].up) {
    if (S.sel?.src === 'c' && S.sel.c === ci && S.sel.i === i) { S.sel = null; hint(''); render(); return; }
    if (runOk(col, i)) {
      S.sel = { src: 'c', c: ci, i };
      const n = col.length - i;
      hint(`${n} Karte${n > 1 ? 'n' : ''} gewählt: werten, verschieben oder ins Haltefach.`);
    } else hint('Das ist keine gültige Folge.');
  } else S.sel = null;
  render();
}

/* ---------- Power- und Schalterkarten ---------- */
function consume(j) {
  const S = G.S, id = S.cons.splice(j, 1)[0];
  S.arm = null;
  S.sel = null;
  return id;
}
function onCons(e) {
  const S = G.S, el = e.target.closest('[data-u]');
  if (!el || !S || S.busy) return;
  const j = +el.dataset.u, d = D[S.cons[j]];
  if (S.first) { hint(d.d); return; }
  if (d.use === 'now') { d.apply(); consume(j); hint(d.n + ' eingesetzt.'); render(); return; }
  S.arm = S.arm === j ? null : j;
  S.sel = null;
  hint(S.arm === null ? '' : d.use === 'col' ? `${d.n}: jetzt eine Spalte antippen.` : `${d.n}: jetzt eine aufgedeckte Karte antippen.`);
  render();
}
function useOn(ci, i) {
  const S = G.S, d = D[S.cons[S.arm]];
  let ok = false;
  if (d.use === 'col') ok = d.apply(ci);
  else if (i !== null) { const c = S.cols[ci][i]; ok = c.up && !c.wild && d.apply(c); }
  if (ok) { consume(S.arm); hint(d.n + ' eingesetzt.'); }
  else hint('Das geht hier nicht. Tippe die Karte erneut an, um abzubrechen.');
  render();
}

/* ---------- Wertung ---------- */
function onScore() {
  const S = G.S;
  if (!S || S.busy || S.sel?.src !== 'c') return;
  const { c, i } = S.sel;
  const { x, steps } = evaluate(S.cols[c].slice(i), false);
  S.busy = true;
  S.arm = null;
  renderBoard();
  play(steps, x, () => {
    S.cols[c].splice(i);
    flip(S.cols[c]);
    S.score += x.total;
    S.money += x.money;
    S.w--;
    S.sel = null;
    S.busy = false;
    render();
    hint(`+${de(x.total)} Punkte, ${x.fires} Auslösungen.`);
    const r = settle();
    if (r === 'won') { render(); show('shop'); }
    else if (r === 'lost') show('over');
  });
}

export function initBoard() {
  $('#piles').addEventListener('click', onPiles);
  $('#cols').addEventListener('click', onCols);
  $('#cons').addEventListener('click', onCons);
  $('#score').addEventListener('click', onScore);
  $('#rail').addEventListener('click', (e) => {
    const el = e.target.closest('[data-p]');
    if (el && G.S && !G.S.busy) show('perk', +el.dataset.p);
  });
  $('#rules').addEventListener('click', (e) => {
    const el = e.target.closest('[data-ri]');
    if (el) { const d = D[G.S.rules[+el.dataset.ri]]; hint(`${d.n}: ${d.d}`); }
  });
  const ro = new ResizeObserver(() => renderBoard());
  ro.observe($('#cols'));
}
