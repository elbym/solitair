import { G } from '../game/state.js';
import { D } from '../game/cards.js';
import { canOn, emptyOk, runOk, flip, targets, maxPasses } from '../game/rules.js';
import { evaluate } from '../game/scoring.js';
import { scoreStack, checkpoint, undo, saveRun } from '../game/run.js';
import { red, de, RK } from '../game/util.js';
import { cfg } from '../storage.js';
import { play } from './anim.js';
import { show } from './modals.js';
import { ui, tile, suit, court } from './icons.js';
import { positions, animateBoard, flyToScore, bump } from './motion.js';
import { dragging } from './drag.js';

const $ = (s) => document.querySelector(s);

export const hint = (t) => ($('#hint').textContent = t);

/* ---------- Anzeige ---------- */
/** how steuert nur die Kartenbewegung, siehe animateBoard. */
export function render(how) {
  const S = G.S;
  if (!S) return;
  $('#hRound').textContent = `Runde ${S.round}`;
  $('#hMoney').textContent = `${de(S.money)} €`;
  $('#hScore').textContent = de(S.score);
  $('#hTarget').textContent = `von ${de(S.target)}`;
  $('#hBar').style.transform = `scaleX(${Math.min(1, S.score / S.target)})`;
  $('#hW').innerHTML = '<i></i>'.repeat(Math.max(0, S.w));
  $('#hW').setAttribute('aria-label', `Noch ${S.w} Wertungen`);
  $('#bossBox').innerHTML = S.boss ? `<div class="boss">${ui('crown')}<span><b>${S.boss.n}.</b> ${S.boss.d}</span></div>` : '';
  renderRail();
  renderBoard(how);
  if (!S.busy) saveRun();
}

function renderRail() {
  const S = G.S;
  $('#rail').innerHTML = S.perks.map((p, j) => tile(p, `data-p="${j}"`, S.boss?.id === 'stumm' && j === 0 ? 'off' : '')).join('');
  $('#rules').innerHTML = S.rules.map((id, j) => tile({ id }, `data-ri="${j}"`, 'flat')).join('');
  $('#slotInfo').textContent = S.perks.length ? `${S.perks.length}/${cfg.slots}` : `Noch keine Vorteilskarten (0/${cfg.slots})`;
  $('#cons').innerHTML = S.cons.map((id, j) => tile({ id }, `data-u="${j}"`, S.arm === j ? 'armed' : '')).join('');
}

// mov = ziehbar: nur diese Karten sperren das Scrollen per Finger
function cardHTML(c, y, attrs, sel, mov) {
  const cls = (sel ? ' sel' : '') + (mov ? ' mov' : '');
  if (!c.up) return `<div class="cd down" style="top:${y}px" ${attrs}></div>`;
  if (c.wild) return `<div class="cd wild${cls}" style="top:${y}px" data-k="joker" ${attrs}><span class="r">★</span><span class="s">★</span></div>`;
  return `<div class="cd${red(c) ? ' red' : ''}${cls}" style="top:${y}px" data-k="${c.r}-${c.s}" ${attrs}><span class="r">${RK[c.r]}${suit(c.s)}</span>${c.r > 10 ? court(c.r) : `<span class="s">${suit(c.s)}</span>`}</div>`;
}

export function renderBoard(how) {
  const S = G.S;
  if (!S) return;
  const before = positions();
  $('#undo').disabled = S.busy || !G.hist.length;
  const W = $('#cols').clientWidth || 700;
  const cw = (W - 36) / 7, ch = cw * 1.4, upMax = cw * 0.6, dn = Math.max(7, cw * 0.14);
  $('#piles').style.gridColumn = `span ${2 + S.hold.length}`;
  $('#cons').style.gridColumn = `span ${5 - S.hold.length}`;
  $('.deck').style.setProperty('--ch', `${ch}px`);
  const wtop = S.waste[S.waste.length - 1];
  const left = maxPasses() - S.passes;
  const stockTxt = `${S.stock.length || (left > 0 ? ui('again') : '–')}`;
  const passTxt = left === Infinity ? 'beliebig oft neu' : `noch ${left}-mal neu`;
  let p = `<div class="pile" style="height:${ch}px"><div class="cd stock${S.stock.length ? '' : ' out'}" data-stock="1" style="top:0" role="button" tabindex="0" aria-label="Nachziehstapel: ${S.stock.length} Karten, ${passTxt}"><b>${stockTxt}</b></div></div>
  <div class="pile" style="height:${ch}px">${wtop ? cardHTML(wtop, 0, 'data-w="1"', S.sel?.src === 'w', true) : '<div class="cd slot" style="top:0"></div>'}</div>`;
  S.hold.forEach((c, k) => {
    p += `<div class="pile" style="height:${ch}px">${c ? cardHTML(c, 0, `data-h="${k}"`, S.sel?.src === 'h' && S.sel.k === k, true) : `<div class="cd slot" style="top:0" data-h="${k}">Halten</div>`}</div>`;
  });
  $('#piles').innerHTML = p;
  const room = innerHeight - $('#cols').offsetTop - $('.act').offsetHeight - 12;
  $('#cols').innerHTML = S.cols
    .map((col, ci) => {
      // Lange Spalten enger legen, damit sie über der Aktionsleiste enden.
      const ups = col.slice(0, -1).filter((c) => c.up).length, downs = Math.max(0, col.length - 1 - ups);
      const up = Math.max(Math.min(cw * 0.42, Math.max(25, cw * 0.21)), Math.min(upMax, (room - ch - downs * dn) / (ups || 1)));
      let y = 0, h = '';
      if (!col.length) h = `<div class="cd slot" style="top:0" data-c="${ci}"></div>`;
      col.forEach((c, i) => {
        const s = S.sel?.src === 'c' && S.sel.c === ci && i >= S.sel.i;
        h += cardHTML(c, y, `data-c="${ci}" data-i="${i}"`, s, runOk(col, i));
        if (i < col.length - 1) y += c.up ? up : dn;
      });
      const last = y;
      return `<div class="col" style="height:${last + ch + 4}px" data-c="${ci}">${h}</div>`;
    })
    .join('');
  markTargets();
  if (how !== 'still') animateBoard(before, how);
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

/** Gültige Ziele der aktuellen Auswahl hervorheben. Ändert nur Klassen, kein Neuaufbau. */
export function markTargets() {
  const S = G.S, sel = S.busy ? null : S.sel;
  const cards = sel ? peek() : [];
  const ok = sel ? targets(cards[0], sel.src === 'c' ? sel.c : -1) : [];
  document.querySelectorAll('#cols .col').forEach((el, i) => el.classList.toggle('ok', ok.includes(i)));
  document.querySelectorAll('#piles .slot[data-h]').forEach((el) => el.classList.toggle('ok', cards.length === 1 && sel.src !== 'h'));
}

/* ---------- Auswahl und Züge ---------- */
const peek = () => {
  const S = G.S;
  return S.sel.src === 'w' ? [S.waste[S.waste.length - 1]] : S.sel.src === 'h' ? [S.hold[S.sel.k]] : S.cols[S.sel.c].slice(S.sel.i);
};
function take() {
  const S = G.S;
  checkpoint();
  if (S.sel.src === 'w') S.waste.pop();
  else if (S.sel.src === 'h') S.hold[S.sel.k] = null;
  else {
    S.cols[S.sel.c].splice(S.sel.i);
    if (flip(S.cols[S.sel.c])) G.hist = []; // Aufgedecktes bleibt endgültig
  }
}
// Eigene Erkennung statt 'dblclick': render() ersetzt die Karte zwischen den beiden Tipps.
const DOUBLE_MS = 400;
let lastTap = { key: null, t: 0 };
function isDouble(key) {
  const t = performance.now();
  const hit = key !== null && lastTap.key === key && t - lastTap.t < DOUBLE_MS;
  lastTap = { key: hit ? null : key, t };
  return hit;
}
/** Doppeltipp: ausgewählte Karte/Folge verschieben, wenn genau eine Spalte passt. */
function autoMove(sel) {
  const S = G.S;
  S.sel = sel;
  const to = targets(peek()[0], sel.src === 'c' ? sel.c : -1);
  if (to.length === 1) { tryMove(to[0]); return; }
  hint(to.length ? 'Mehrere Plätze möglich: Zielspalte antippen.' : 'Kein passender Platz frei.');
  render();
}
export function tryMove(t) {
  const S = G.S, tc = S.cols[t], moving = peek(), top = tc[tc.length - 1];
  const ok = top ? canOn(top, moving[0]) : emptyOk(moving[0]);
  S.sel = ok ? S.sel : null;
  if (!ok) { hint('Passt dort nicht.'); render(); return; }
  take();
  tc.push(...moving);
  S.sel = null;
  lastTap.key = null;
  hint('');
  render();
}

/** Ausgewählte Einzelkarte ins freie Haltefach k legen. */
export function park(k) {
  const S = G.S, m = peek();
  if (m.length !== 1) { S.sel = null; hint('Ins Haltefach passt nur eine einzelne Karte.'); render(); return; }
  take();
  S.hold[k] = m[0];
  S.sel = null;
  hint('Karte im Haltefach geparkt.');
  render();
}

function onUndo() {
  if (!G.S || G.S.busy || !undo()) return;
  lastTap.key = null;
  hint('Zug zurückgenommen.');
  render();
}

function onPiles(e) {
  const S = G.S;
  if (!S || S.busy || S.first) return;
  if (e.target.closest('[data-stock]')) {
    isDouble(null);
    let how;
    if (S.stock.length) {
      // Im ersten Durchlauf ist die Karte neu und damit endgültig, danach ist sie bekannt.
      if (S.passes) checkpoint();
      else G.hist = [];
      how = 'draw';
      const c = S.stock.pop(); c.up = true; S.waste.push(c);
    } else if (S.waste.length && S.passes < maxPasses()) { checkpoint(); S.stock = S.waste.reverse().map((c) => ((c.up = false), c)); S.waste = []; S.passes++; }
    else hint('Der Nachziehstapel ist aufgebraucht.');
    S.sel = null;
    render(how);
    return;
  }
  if (e.target.closest('[data-w]')) {
    if (isDouble('w')) { autoMove({ src: 'w' }); return; }
    S.sel = S.sel?.src === 'w' ? null : { src: 'w' };
    render();
    hint(S.sel ? 'Jetzt Spalte oder Haltefach antippen.' : '');
    return;
  }
  const h = e.target.closest('[data-h]');
  if (!h) return;
  const k = +h.dataset.h;
  if (S.sel && !S.hold[k]) {
    park(k);
    return;
  }
  if (S.hold[k]) {
    if (isDouble('h' + k)) { autoMove({ src: 'h', k }); return; }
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
  if (S.arm !== null && D[S.cons[S.arm]].use !== 'now') { useOn(ci, i); return; }
  S.arm = null;
  if (isDouble(i === null ? null : `c${ci}-${i}`) && runOk(col, i)) { autoMove({ src: 'c', c: ci, i }); return; }
  if (S.sel && !(S.sel.src === 'c' && S.sel.c === ci)) {
    // Passt es nicht, wird die angetippte Karte zur neuen Auswahl (weiter unten).
    if (i === null || targets(peek()[0]).includes(ci)) { tryMove(ci); return; }
  }
  if (i !== null && col[i].up) {
    if (S.sel?.src === 'c' && S.sel.c === ci && S.sel.i === i) { S.sel = null; hint(''); render(); return; }
    if (runOk(col, i)) {
      S.sel = { src: 'c', c: ci, i };
      const n = col.length - i;
      hint(S.round === 1 ? (n > 1 ? `${n} Karten: werten oder verschieben.` : 'Werten, verschieben oder halten.') : '');
    } else { S.sel = null; hint('Das ist keine gültige Folge.'); }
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
  // Der erste Tipp erklärt die Karte, erst der zweite setzt sie ein.
  if (d.use === 'now' && S.arm === j) { checkpoint(); d.apply(); consume(j); hint(d.n + ' eingesetzt.'); render(); return; }
  S.arm = S.arm === j ? null : j;
  S.sel = null;
  hint(S.arm === null ? '' : `${d.n}: ${d.d}. ${d.use === 'now' ? 'Nochmal tippen zum Einsetzen.' : d.use === 'col' ? 'Jetzt eine Spalte antippen.' : 'Jetzt eine Karte antippen.'}`.replace('..', '.'));
  render();
}
function useOn(ci, i) {
  const S = G.S, d = D[S.cons[S.arm]];
  let ok = false;
  checkpoint();
  if (d.use === 'col') ok = d.apply(ci);
  else if (i !== null) { const c = S.cols[ci][i]; ok = c.up && !c.wild && d.apply(c); }
  if (!ok) G.hist.pop();
  else if (d === D.c_auf) G.hist = []; // Aufgedecktes bleibt endgültig
  if (ok) { consume(S.arm); hint(d.n + ' eingesetzt.'); }
  else hint('Das geht hier nicht. Tippe die Karte erneut an, um abzubrechen.');
  render();
}

/* ---------- Wertung ---------- */
function onScore() {
  const S = G.S;
  if (!S || S.busy || S.sel?.src !== 'c') return;
  const { c, i } = S.sel;
  S.busy = true;
  S.arm = null;
  renderBoard(); // Tisch vor der Wertung bleibt während der Animation stehen
  const { x, steps, rec, result: r } = scoreStack(c, i);
  saveRun();
  play(steps, x, rec, async (skipped) => {
    if (!skipped) await flyToScore([...document.querySelectorAll('#cols .cd.sel')]);
    S.busy = false;
    render();
    bump($('#hScore'));
    hint(`+${de(x.total)} Punkte`);
    if (r === 'won') show('shop');
    else if (r === 'lost') show('over');
  });
}

export function initBoard() {
  $('#cfgBtn').innerHTML = ui('gear');
  $('#undo').innerHTML = ui('undo');
  $('#piles').addEventListener('click', onPiles);
  $('#cols').addEventListener('click', onCols);
  $('#cons').addEventListener('click', onCons);
  $('#score').addEventListener('click', onScore);
  $('#undo').addEventListener('click', onUndo);
  $('#rail').addEventListener('click', (e) => {
    const el = e.target.closest('[data-p]');
    if (el && G.S && !G.S.busy) show('perk', 'p' + el.dataset.p);
  });
  $('#rules').addEventListener('click', (e) => {
    const el = e.target.closest('[data-ri]');
    if (el && !G.S.busy) show('perk', 'r' + el.dataset.ri);
  });
  const ro = new ResizeObserver(() => { if (!G.S?.busy && !dragging()) renderBoard('still'); });
  ro.observe($('#cols'));
}
