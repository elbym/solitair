import { G } from '../game/state.js';
import { D, RARITY, rarity, desc } from '../game/cards.js';
import {
  MODES, MAX_BUYS, targetFor, rerollCost, canAdd,
  newRun, dealRound, prepareShop, buy, buyPack, reroll, sell, movePerk, add,
} from '../game/run.js';
import { de, today } from '../game/util.js';
import { cfg, save } from '../storage.js';
import { render, hint } from './board.js';

const $ = (s) => document.querySelector(s);
let view = null, arg = null, prev = null;

export function show(v, a) {
  view = v;
  arg = a;
  $('#md').classList.add('on');
  draw();
}
export function hide() {
  view = null;
  $('#md').classList.remove('on');
}

function offerHTML(id, attr) {
  const S = G.S, d = D[id];
  const fresh = !cfg.seen.includes(id);
  const ok = attr === 'pick' ? canAdd(id) : S.money >= d.c && canAdd(id) && S.buys < MAX_BUYS;
  const rar = rarity(id);
  return `<div class="pk ${d.k} rar${rar}"><span class="k">${d.k}${rar ? ` · <strong>${RARITY[rar]}</strong>` : ''}</span><b>${d.n}</b><p>${desc({ id })}</p>${fresh ? '<span class="new">neu</span>' : ''}<button data-${attr}="${id}" ${ok ? '' : 'disabled'}>${attr === 'pick' ? 'Nehmen' : `Kaufen · ${d.c} €`}</button></div>`;
}

const V = {
  mode: () => `<h2>Neuer Run</h2><p class="pay">Wähle einen Spielmodus.${cfg.daily && cfg.daily.d === today() ? ` Heutiger Tagesrekord: ${cfg.daily.best} Runden.` : ''}</p>
    <div class="modes" style="margin-top:12px">${Object.entries(MODES).map(([k, m]) => `<button data-mode="${k}"><b>${m.n}</b><span>${m.d}</span></button>`).join('')}</div>
    ${G.S ? '<div class="row"><button class="ghost" data-back>Zurück</button></div>' : ''}`,

  shop: () => {
    const S = G.S, full = S.buys >= MAX_BUYS, pk = S.pack;
    let offers = S.offers.map((id) => (id ? offerHTML(id, 'buy') : '<div class="pk empty">gekauft</div>')).join('');
    if (!pk.bought) offers += `<div class="pk pack"><span class="k">Paket</span><b>Überraschungspaket</b><p>Drei zufällige Karten, du nimmst eine davon.</p><button data-pack ${S.money < pk.cost || full ? 'disabled' : ''}>Kaufen · ${pk.cost} €</button></div>`;
    const choose = pk.choices
      ? `<h3>Paket geöffnet: wähle eine Karte</h3><div class="offers">${pk.choices.map((id) => offerHTML(id, 'pick')).join('')}</div><div class="row"><button class="ghost" data-nopick>Keine nehmen</button></div>`
      : '';
    const mine = [
      ...S.perks.map((p, j) => ['p', j, D[p.id], desc(p)]),
      ...S.rules.map((id, j) => ['r', j, D[id], D[id].d]),
      ...S.cons.map((id, j) => ['u', j, D[id], D[id].d]),
    ];
    const list = mine.length
      ? mine.map(([t, j, d, ds]) => `<div><span><b>${d.n}</b> <small>(${d.k})</small>: ${ds}</span>${t === 'p' ? `<button data-l="${j}" aria-label="nach links" ${j ? '' : 'disabled'}>◀</button><button data-r="${j}" aria-label="nach rechts" ${j < S.perks.length - 1 ? '' : 'disabled'}>▶</button>` : ''}<button data-sell="${t}${j}">+${Math.floor(d.c / 2)} €</button></div>`).join('')
      : '<p class="pay">Noch keine Karten.</p>';
    const nb = S.nextBoss ? `Nächste Runde ist eine Boss-Runde: <b>${S.nextBoss.n}</b>. ${S.nextBoss.d}` : `Nächstes Ziel: ${de(targetFor(S.round))} Punkte.`;
    return `<h2>${S.first ? 'Dein Run beginnt' : 'Laden'}</h2>${(S.pay || []).map((l) => `<p class="pay">${l}</p>`).join('')}
      <h3>${S.money} € · Käufe ${S.buys}/${MAX_BUYS} · Vorteil ${S.perks.length}/${cfg.slots} · Power ${S.cons.length}/${cfg.cons}</h3>${choose}<div class="offers">${offers}</div>
      <h3>Deine Karten</h3><div class="mine">${list}</div>
      <p class="pay" style="margin-top:14px">${nb}</p>
      <div class="row"><button class="ghost" data-reroll ${S.money < rerollCost() || pk.choices ? 'disabled' : ''}>Neu würfeln · ${rerollCost()} €</button><button class="gold" data-go ${pk.choices ? 'disabled' : ''}>Runde ${S.round} starten</button></div>`;
  },

  perk: (j) => {
    const S = G.S, p = S.perks[j];
    if (!p) return '';
    const d = D[p.id];
    return `<h2>${d.n}</h2><p class="pay">${d.k} · ${desc(p)}</p>
      <div class="row"><button class="ghost" data-l="${j}" ${j ? '' : 'disabled'}>◀ nach links</button><button class="ghost" data-r="${j}" ${j < S.perks.length - 1 ? '' : 'disabled'}>nach rechts ▶</button></div>
      <div class="row"><button class="ghost" data-sell="p${j}">Verkaufen · +${Math.floor(d.c / 2)} €</button><button class="gold" data-close>Fertig</button></div>`;
  },

  over: () => {
    const S = G.S;
    const done = S.round - 1, pct = Math.floor((S.score / S.target) * 100);
    const stat = (n, v, best) => `<div><small>${n}</small><span class="num">${v}</span><small>Rekord ${best}</small></div>`;
    return `<h2>${done > S.bestBefore ? 'Neuer Rekord!' : 'Run vorbei'}</h2><p class="pay">Runde ${S.round}: ${de(S.score)} von ${de(S.target)} Punkten (${pct} %).${S.mode === 'daily' && cfg.daily ? ` Tagesrekord: ${cfg.daily.best} Runden.` : ''}</p>
      <div class="hud stats">${stat('Geschaffte Runden', done, cfg.best)}${stat('Beste Wertung', de(S.stats.score), de(cfg.bestScore))}${stat('Längste Kette', de(S.stats.chain), de(cfg.bestChain))}</div>
      <div class="row"><button class="ghost" data-new>Anderer Modus</button><button class="gold" data-mode="${S.mode}">Gleicher Modus nochmal</button></div>`;
  },

  cfg: () => `<h2>Einstellungen</h2>
    <label for="sl">Vorteilskarten-Slots: <b id="slv">${cfg.slots}</b> <small>(Original: 5)</small></label><input id="sl" type="range" min="1" max="20" value="${cfg.slots}">
    <label for="sc">Slots für Power- und Schalterkarten: <b id="scv">${cfg.cons}</b></label><input id="sc" type="range" min="1" max="8" value="${cfg.cons}">
    <label for="sp">Animationstempo</label><select id="sp"><option value="1.6">gemütlich</option><option value="1">normal</option><option value="0.45">schnell</option><option value="0">sofort</option></select>
    <label class="chk"><input id="so" type="checkbox" ${cfg.sound ? 'checked' : ''}> Töne bei der Wertung</label>
    <p class="pay" style="margin-top:12px">Rekord: ${cfg.best} Runden, beste Wertung ${de(cfg.bestScore)}, längste Kette ${de(cfg.bestChain)}. Solidex: ${cfg.seen.length} von ${Object.keys(D).length} Karten entdeckt.</p>
    <div class="row"><button class="ghost" data-dex>Solidex</button><button class="ghost" data-new>Neuer Run</button><button class="gold" data-close>Fertig</button></div>`,

  dex: () => `<h2>Solidex</h2><p class="pay">Gekaufte Karten werden hier festgehalten, auch wenn der Run scheitert.</p>
    <div class="dex" style="margin-top:12px">${Object.entries(D).map(([id, d]) => (cfg.seen.includes(id) ? `<div><b>${d.n}</b><br>${d.k}</div>` : `<div class="no"><b>???</b><br>${d.k}</div>`)).join('')}</div>
    <div class="row"><button class="gold" data-close>Zurück</button></div>`,
};

function draw() {
  $('#sheet').innerHTML = V[view](arg);
  if (view === 'cfg') {
    $('#sp').value = String(cfg.speed);
    $('#sl').addEventListener('input', (e) => { cfg.slots = +e.target.value; $('#slv').textContent = cfg.slots; save(); render(); });
    $('#sc').addEventListener('input', (e) => { cfg.cons = +e.target.value; $('#scv').textContent = cfg.cons; save(); render(); });
    $('#sp').addEventListener('change', (e) => { cfg.speed = +e.target.value; save(); });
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
    hide();
    render();
    return;
  }
  if ('go' in ds) {
    S.pay = null;
    dealRound();
    hide();
    render();
    hint(S.boss ? 'Boss-Runde: ' + S.boss.n + '.' : 'Tippe eine aufgedeckte Karte an.');
    return;
  }
  if ('buy' in ds) buy(ds.buy);
  else if ('pack' in ds) buyPack();
  else if ('pick' in ds) { if (canAdd(ds.pick)) add(ds.pick); S.pack.choices = null; }
  else if ('nopick' in ds) S.pack.choices = null;
  else if ('l' in ds) { const k = movePerk(+ds.l, -1); if (view === 'perk') arg = k; }
  else if ('r' in ds) { const k = movePerk(+ds.r, 1); if (view === 'perk') arg = k; }
  else if ('reroll' in ds) reroll();
  else if ('sell' in ds) {
    const id = sell(ds.sell[0], +ds.sell.slice(1), view !== 'shop');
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
