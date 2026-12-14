import { G } from '../game/state.js';
import { D, RARITY, rarity, desc } from '../game/cards.js';
import {
  MODES, MAX_BUYS, targetFor, rerollCost, canAdd,
  newRun, dealRound, prepareShop, buy, buyPack, reroll, sell, movePerk, add,
} from '../game/run.js';
import { de, today } from '../game/util.js';
import { cfg, save } from '../storage.js';
import { render, hint } from './board.js';
import { ui, icon, tile, badge, FACES, face, faceCls } from './icons.js';

const $ = (s) => document.querySelector(s);
const nextTarget = () => targetFor(G.S.round);
// Kartenrückseiten: Id (Muster in style.css, Grafik in assets/backs) → Name
const BACKS = { zitronen: 'Zitronen', kontur: 'Kontur', rauten: 'Rauten', vierfarbig: 'Vierfarbig', pixel: 'Pixel', ringe: 'Ringe', sterne: 'Sterne', medaillon: 'Medaillon', wellen: 'Wellen' };
// Passende Rückseite je Vorderseite, wird beim Wechsel mit umgestellt
const BACK_FOR = { limonade: 'zitronen', pur: 'kontur', klassisch: 'rauten', vierfarbig: 'vierfarbig', pixel: 'pixel' };
const setBack = (id) => { document.documentElement.dataset.back = cfg.back = id; save(); };
// Beispielkarten für die Auswahl der Vorderseite
const sample = (f) => [{ r: 7, s: 1 }, { r: 13, s: 0 }].map((c) => `<span class="cd${faceCls(c, f)}">${face(c, f)}</span>`).join('');
const picks = (name, legend, opts, preview) => `<fieldset class="picks ${name}"><legend>${legend}</legend>${Object.entries(opts).map(([id, n]) => `<label><input type="radio" name="${name}" value="${id}" ${cfg[name] === id ? 'checked' : ''}>${preview(id)}<span>${n}</span></label>`).join('')}</fieldset>`;
let view = null, arg = null, prev = null;

export function show(v, a) {
  view = v;
  arg = a;
  $('#md').classList.add('on');
  draw();
  $('#sheet').scrollTop = 0;
}
export function hide() {
  view = null;
  $('#md').classList.remove('on');
}

function offerHTML(id, attr) {
  const S = G.S, d = D[id];
  const ok = attr === 'pick' ? canAdd(id) : S.money >= d.c && canAdd(id) && S.buys < MAX_BUYS;
  return `<div class="offer ${d.k}">${icon(id)}<small>${d.k}${cfg.seen.includes(id) ? '' : ' · neu'}</small><b>${d.n}</b>${badge(id)}<p>${desc({ id })}</p><button data-${attr}="${id}" aria-label="${d.n} ${attr === 'pick' ? 'nehmen' : `kaufen für ${d.c} €`}" ${ok ? '' : 'disabled'}>${attr === 'pick' ? 'Nehmen' : `${d.c} €`}</button></div>`;
}

const V = {
  mode: () => `<div class="hello"><div class="fan" aria-hidden="true"><i></i><i></i><i></i></div><h2>Stapelkette</h2><p>Stapel bauen, werten, Ketten auslösen.</p></div>
    <div class="modes">${Object.entries(MODES).map(([k, m]) => `<button data-mode="${k}">${ui(k)}<span><b>${m.n}</b>${m.d}${k === 'daily' && cfg.daily?.d === today() ? ` Heute: ${cfg.daily.best} Runden.` : ''}</span></button>`).join('')}</div>
    ${G.S ? '<div class="row"><button class="ghost" data-back>Zurück</button></div>' : ''}`,

  shop: () => {
    const S = G.S, full = S.buys >= MAX_BUYS, pk = S.pack;
    let offers = S.offers.map((id) => (id ? offerHTML(id, 'buy') : '<div class="offer sold">gekauft</div>')).join('');
    if (!pk.bought) offers += `<div class="offer pack">${ui('gift')}<small>Paket</small><b>Überraschung</b><p>Drei Karten, eine davon darfst du behalten.</p><button data-pack aria-label="Paket kaufen für ${pk.cost} €" ${S.money < pk.cost || full ? 'disabled' : ''}>${pk.cost} €</button></div>`;
    const nb = S.nextBoss ? `<div class="boss">${ui('crown')}<span>Boss-Runde: <b>${S.nextBoss.n}.</b> ${S.nextBoss.d}</span></div>` : '';
    const mine = S.perks.map((p, j) => tile(p, `data-item="p${j}"`)).join('') + S.rules.map((id, j) => tile({ id }, `data-item="r${j}"`, 'flat')).join('') + S.cons.map((id, j) => tile({ id }, `data-item="u${j}"`)).join('');
    const body = pk.choices
      ? `<h3>Such dir eine aus</h3><div class="offers">${pk.choices.map((id) => offerHTML(id, 'pick')).join('')}</div><div class="row"><button class="ghost" data-nopick>Keine nehmen</button></div>`
      : `<div class="offers">${offers}</div>`;
    return `<div class="awning"></div>
      <div class="shophead"><h2>${S.first ? 'Erster Einkauf' : 'Laden'}</h2><span class="money">${de(S.money)} €</span></div>
      ${S.pay ? `<ul class="pay">${S.pay.map((l) => `<li>${l}</li>`).join('')}</ul>` : ''}
      ${body}
      <h3>Deine Karten <small>Vorteil ${S.perks.length}/${cfg.slots} · Power ${S.cons.length}/${cfg.cons}</small></h3>
      ${mine ? `<div class="mine">${mine}</div>` : '<p class="pay">Noch keine. Tippe oben auf einen Preis.</p>'}
      ${nb}
      <div class="foot"><p>Noch ${MAX_BUYS - S.buys} Käufe · Ziel Runde ${S.round}: <b>${de(nextTarget())}</b></p><div class="row"><button class="ghost" data-reroll ${S.money < rerollCost() || pk.choices ? 'disabled' : ''}>Neu würfeln ${rerollCost()}\u00a0€</button><button class="gold" data-go ${pk.choices ? 'disabled' : ''}>Runde ${S.round} starten</button></div></div>`;
  },

  // a = Art + Index: p Vorteil, r Regel/Ticket, u Verbrauch
  perk: (a) => {
    const S = G.S, t = a[0], j = +a.slice(1);
    const p = t === 'p' ? S.perks[j] : { id: (t === 'r' ? S.rules : S.cons)[j] };
    if (!p?.id) return '';
    const d = D[p.id], inShop = S.phase === 'shop';
    const chain = t === 'p' && S.perks.length > 1
      ? `<h3>Reihenfolge der Kette</h3><div class="mine">${S.perks.map((q, k) => tile(q, `data-item="p${k}"`, k === j ? 'cur' : '')).join('')}</div>
      <div class="row"><button class="ghost" data-l="${j}" ${j ? '' : 'disabled'}>Nach links</button><button class="ghost" data-r="${j}" ${j < S.perks.length - 1 ? '' : 'disabled'}>Nach rechts</button></div>`
      : '';
    return `<div class="detail"><span class="tile ${d.k}">${icon(p.id)}</span><div><small>${d.k}</small><h2>${d.n}</h2>${badge(p.id)}</div></div><p>${desc(p)}</p>${chain}
      <div class="row">${inShop || t === 'p' ? `<button class="ghost" data-sell="${a}">Verkaufen +${Math.floor(d.c / 2)} €</button>` : ''}<button class="gold" data-close>Fertig</button></div>`;
  },

  over: () => {
    const S = G.S;
    const done = S.round - 1, pct = Math.floor((S.score / S.target) * 100);
    const stat = (n, v, best) => `<div><dt>${n}</dt><dd>${v}<small>Rekord ${best}</small></dd></div>`;
    return `<h2>${done > S.bestBefore ? 'Neuer Rekord!' : 'Run vorbei'}</h2><p class="pay">Runde ${S.round}: ${de(S.score)} von ${de(S.target)} Punkten (${pct} %).${S.mode === 'daily' && cfg.daily ? ` Tagesrekord: ${cfg.daily.best} Runden.` : ''}</p>
      <dl class="stats">${stat('Geschaffte Runden', done, cfg.best)}${stat('Beste Wertung', de(S.stats.score), de(cfg.bestScore))}${stat('Längste Kette', de(S.stats.chain), de(cfg.bestChain))}</dl>
      <div class="row"><button class="ghost" data-new>Anderer Modus</button><button class="gold" data-mode="${S.mode}">Nochmal spielen</button></div>`;
  },

  cfg: () => `<h2>Einstellungen</h2>
    <label for="sl">Vorteilskarten-Slots: <b id="slv">${cfg.slots}</b> <small>(Original: 5)</small></label><input id="sl" type="range" min="1" max="20" value="${cfg.slots}">
    <label for="sc">Slots für Power- und Schalterkarten: <b id="scv">${cfg.cons}</b></label><input id="sc" type="range" min="1" max="8" value="${cfg.cons}">
    <label for="sp">Animationstempo</label><select id="sp"><option value="1.6">gemütlich</option><option value="1">normal</option><option value="0.45">schnell</option><option value="0">sofort</option></select>
    <label class="chk"><input id="so" type="checkbox" ${cfg.sound ? 'checked' : ''}> Töne bei der Wertung</label>
    ${picks('face', 'Kartenvorderseite', FACES, (id) => `<i aria-hidden="true">${sample(id)}</i>`)}
    ${picks('back', 'Kartenrückseite', BACKS, (id) => `<i data-back="${id}"></i>`)}
    <p class="pay" style="margin-top:12px">Rekord: ${cfg.best} Runden, beste Wertung ${de(cfg.bestScore)}, längste Kette ${de(cfg.bestChain)}. Solidex: ${cfg.seen.length} von ${Object.keys(D).length} Karten entdeckt.</p>
    <p class="pay">Eigener Prototyp, angelehnt an Solitaire(ish). Karten, Werte und Balancing sind frei erfunden.</p>
    <div class="row"><button class="ghost" data-dex>Solidex</button><button class="ghost" data-new>Neuer Run</button><button class="gold" data-close>Fertig</button></div>`,

  dex: () => `<h2>Solidex</h2><p class="pay">Gekaufte Karten bleiben hier, auch wenn der Run scheitert.</p>
    <div class="dex">${Object.entries(D).map(([id, d]) => (cfg.seen.includes(id) ? `<div><span class="tile ${d.k}">${icon(id)}</span>${d.n}</div>` : '<div class="no"><span class="tile">?</span>Unbekannt</div>')).join('')}</div>
    <div class="row"><button class="gold" data-close>Zurück</button></div>`,
};

function draw() {
  $('#md').classList.toggle('full', view === 'shop' || view === 'mode');
  $('#md').dataset.view = view;
  $('#sheet').innerHTML = V[view](arg);
  if (view === 'cfg') {
    $('#sp').value = String(cfg.speed);
    $('#sl').addEventListener('input', (e) => { cfg.slots = +e.target.value; $('#slv').textContent = cfg.slots; save(); render(); });
    $('#sc').addEventListener('input', (e) => { cfg.cons = +e.target.value; $('#scv').textContent = cfg.cons; save(); render(); });
    $('#sp').addEventListener('change', (e) => { cfg.speed = +e.target.value; save(); });
    $('.picks.face').addEventListener('change', (e) => { cfg.face = e.target.value; setBack(BACK_FOR[cfg.face]); $(`.picks.back [value=${cfg.back}]`).checked = true; render('still'); });
    $('.picks.back').addEventListener('change', (e) => setBack(e.target.value));
    $('#so').addEventListener('change', (e) => { cfg.sound = e.target.checked; save(); });
  }
}

/** Gespeicherten Run anzeigen (G.S ist schon geladen). */
export function resume() {
  const S = G.S;
  $('#modeTag').textContent = MODES[S.mode].n;
  render();
  if (S.phase === 'shop') show('shop');
  else hint('Weiter geht’s: Runde ' + S.round + '.');
}

function startRun(mode) {
  newRun(mode);
  $('#modeTag').textContent = MODES[mode].n;
  prepareShop();
  render();
  show('shop');
}

function onSheet(e) {
  const t = e.target.closest('button');
  if (!t) return;
  const ds = t.dataset, S = G.S;
  if ('mode' in ds) { prev = null; startRun(ds.mode); return; }
  if ('new' in ds) { prev = null; show('mode'); return; }
  if ('back' in ds) { if (prev) show(...prev); else if (S.phase !== 'play') show(S.phase); else hide(); prev = null; return; }
  if ('dex' in ds) { show('dex'); return; }
  if ('close' in ds) {
    if (view === 'dex') { show('cfg'); return; }
    if (view === 'cfg' && prev) { show(...prev); prev = null; return; }
    if (view === 'perk' && S.phase === 'shop') { show('shop'); return; }
    hide();
    render();
    return;
  }
  if ('item' in ds) { show('perk', ds.item); return; }
  if ('go' in ds) {
    S.pay = null;
    dealRound();
    hide();
    render('deal');
    hint(S.round === 1 ? 'Ziehen oder antippen. Doppeltippen legt automatisch an.' : '');
    return;
  }
  if ('buy' in ds) buy(ds.buy);
  else if ('pack' in ds) buyPack();
  else if ('pick' in ds) { if (canAdd(ds.pick)) add(ds.pick); S.pack.choices = null; }
  else if ('nopick' in ds) S.pack.choices = null;
  else if ('l' in ds) { const k = movePerk(+ds.l, -1); if (view === 'perk') arg = 'p' + k; }
  else if ('r' in ds) { const k = movePerk(+ds.r, 1); if (view === 'perk') arg = 'p' + k; }
  else if ('reroll' in ds) reroll();
  else if ('sell' in ds) {
    const id = sell(ds.sell[0], +ds.sell.slice(1), S.phase === 'play');
    if (view === 'perk' && S.phase === 'shop') { render(); show('shop'); return; }
    if (view === 'perk') { hide(); render(); hint(`${D[id].n} verkauft.`); return; }
  }
  render();
  draw();
}

export function initModals() {
  $('#sheet').addEventListener('click', onSheet);
  $('#cfgBtn').addEventListener('click', () => {
    if (G.S?.busy) return;
    prev = view ? [view, arg] : null;
    show('cfg');
  });
}
