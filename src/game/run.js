import { G } from './state.js';
import { D, PASS, kindOf, rarity, isSlot, isCons } from './cards.js';
import { has, count, flip } from './rules.js';
import { evaluate } from './scoring.js';
import { seeded, shuffle, today } from './util.js';
import { cfg, save, readRun, writeRun } from '../storage.js';

export const CURSES = [
  { id: 'rev', n: 'Umgekehrt', d: 'Karten werden aufsteigend angelegt, leere Spalten nehmen nur Asse.' },
  { id: 'kopf', n: 'Kopfsteuer', d: 'Bildkarten geben 0 Chips.' },
  { id: 'geiz', n: 'Geiz', d: 'Nur 2 Wertungen in dieser Runde.' },
  { id: 'stumm', n: 'Schweigen', d: 'Deine erste Vorteilskarte ist deaktiviert.' },
  { id: 'rot', n: 'Rotsperre', d: 'Rote Karten geben 0 Chips.' },
  { id: 'daempf', n: 'Dämpfer', d: 'Der Grund-Mult ist halbiert.' },
  { id: 'nebel', n: 'Nebel', d: 'Nur die unterste Karte jeder Spalte liegt offen.' },
  { id: 'sperre', n: 'Verriegelt', d: 'In dieser Runde gibt es kein Haltefach.' },
  { id: 'einbahn', n: 'Einbahnstraße', d: 'Der Nachziehstapel läuft nur einmal durch (außer mit Nachschub).' },
];

export const MODES = {
  easy: { n: 'Einfaches Stapeln', d: 'Alle Karten liegen offen. Der Standard.' },
  hidden: { n: 'Verdeckte Karten', d: 'Wie Klondike: Jede Runde beginnt mit verdeckten Karten, die aufgedeckt werden müssen.' },
  half: { n: 'Halbes Deck', d: 'Nur ♠ und ♥: weniger Karten, weniger Stapelmöglichkeiten.' },
  noten: { n: 'Keine Zehner', d: 'Ohne 10er. In jeder Farbe entsteht eine Lücke, Schalter werden wichtig.' },
  daily: { n: 'Täglich', d: 'Gleiches Mischen und gleicher Laden für alle an einem Tag. Ein Rekord pro Tag.' },
};

/**
 * Rundenziel: 150 × 1,85^(r-1), Boss-Runden (jede 3.) ×1,25, auf 10 gerundet.
 * Maßstab: König bis Ass ohne Vorteilskarten bringt 1.235 Punkte. Ab Runde 6 reichen
 * drei solche Folgen nicht mehr, dann braucht es Ketten.
 */
export const targetFor = (r) => Math.round((150 * Math.pow(1.85, r - 1) * (r % 3 === 0 ? 1.25 : 1)) / 10) * 10;
export const BOSS_DEFEATED_ROUND = 9;
export const MAX_BUYS = 4;
export const PACK_COST = 5;
/** Ziehgewichte nach Seltenheit: gewöhnlich, selten, episch. */
export const SHOP_WEIGHTS = [6, 3, 1];
export const PACK_WEIGHTS = [3, 3, 2];
/** Bonusgeld für ein deutlich übertroffenes Ziel. */
export const overBonus = (score, target) => (score >= 5 * target ? 5 : score >= 2 * target ? 2 : 0);
export const START_MONEY = 6;
export const START_REROLL = 4;

export const rerollCost = () => Math.max(1, G.S.reroll - (has('t_rabatt') ? 2 : 0));
export const holdN = () => 1 + count('t_fach');

export function newRun(mode) {
  G.rng = mode === 'daily' ? seeded('stapelkette-' + today()) : Math.random;
  G.hist = [];
  G.S = {
    mode, phase: 'shop', day: today(), bestBefore: cfg.best, stats: { score: 0, chain: 0 }, cursed: [], round: 1, money: START_MONEY,
    perks: [], rules: [], cons: [],
    cols: [[], [], [], [], [], [], []], stock: [], waste: [], hold: [null],
    score: 0, target: targetFor(1), w: 0, passes: 0,
    boss: null, nextBoss: null,
    sel: null, arm: null, uid: 0, busy: false,
    offers: [], pack: null, buys: 0, reroll: START_REROLL, pay: null, first: true,
  };
  return G.S;
}

/** Neues Deck je nach Modus mischen und austeilen; Wertungen und Boni setzen. */
export function dealRound() {
  const S = G.S;
  G.hist = [];
  S.phase = 'play';
  S.boss = S.nextBoss;
  const deck = [];
  const suits = S.mode === 'half' ? [0, 1] : [0, 1, 2, 3];
  for (const s of suits) for (let r = 1; r <= 13; r++) if (!(S.mode === 'noten' && r === 10)) deck.push({ r, s, up: false });
  shuffle(deck);
  const sizes = deck.length < 40 ? [1, 1, 2, 2, 3, 3, 4] : [1, 2, 3, 4, 5, 6, 7];
  const allUp = S.mode !== 'hidden' && S.boss?.id !== 'nebel';
  S.cols = sizes.map((n) => {
    const c = deck.splice(0, n);
    c.forEach((x, i) => (x.up = allUp || i === n - 1));
    return c;
  });
  S.stock = deck;
  S.waste = [];
  S.hold = Array(S.boss?.id === 'sperre' ? 0 : holdN()).fill(null);
  S.passes = 0;
  S.score = 0;
  S.target = targetFor(S.round);
  S.w = 3 + count('r_zug') - (S.boss?.id === 'geiz' ? 1 : 0) + (S.boss && has('t_boss') ? 1 : 0);
  if (has('t_treue')) S.money += 2;
  S.sel = null;
  S.arm = null;
  S.first = false;
}

/**
 * Wertet Spalte c ab Index i und übernimmt das Ergebnis sofort in den Zustand.
 * Die UI spielt die Animation danach ab, ein Neuladen mittendrin ändert also nichts.
 */
export function scoreStack(c, i) {
  const S = G.S;
  const { x, steps } = evaluate(S.cols[c].slice(i), false);
  S.cols[c].splice(i);
  flip(S.cols[c]);
  S.score += x.total;
  S.money += x.money;
  S.w--;
  S.sel = null;
  G.hist = [];
  S.stats.score = Math.max(S.stats.score, x.total);
  S.stats.chain = Math.max(S.stats.chain, x.fires);
  // Der allererste Wert ist kein gefeierter Rekord.
  const rec = (cfg.bestScore > 0 && x.total > cfg.bestScore) || (cfg.bestChain > 0 && x.fires > cfg.bestChain);
  cfg.bestScore = Math.max(cfg.bestScore, x.total);
  cfg.bestChain = Math.max(cfg.bestChain, x.fires);
  save();
  return { x, steps, rec, result: settle() };
}

/** Nach einer Wertung: 'won' (Laden vorbereitet), 'lost' oder null (weiterspielen). */
export function settle() {
  const S = G.S;
  if (S.score >= S.target) {
    const base = S.boss ? 5 : 3;
    const left = S.w;
    const over = overBonus(S.score, S.target);
    const int = Math.min(has('t_zins') ? 10 : 5, Math.floor(S.money / 5));
    S.pay = [`Runde ${S.round} geschafft: +${base} €`, left ? `Übrige Wertungen: +${left} €` : '', over ? `Ziel ${over === 5 ? 'fünffach' : 'doppelt'} übertroffen: +${over} €` : '', int ? `Zinsen: +${int} €` : ''].filter(Boolean);
    S.money += base + left + over + int;
    if (S.round === BOSS_DEFEATED_ROUND) S.pay.unshift('Der König ist besiegt. Ab jetzt geht es endlos weiter.');
    S.round++;
    record();
    prepareShop();
    return 'won';
  }
  if (S.w <= 0) {
    S.phase = 'over';
    record();
    return 'lost';
  }
  return null;
}

export function record() {
  const r = G.S.round - 1;
  cfg.best = Math.max(cfg.best, r);
  if (G.S.mode === 'daily' && G.S.day === today()) {
    if (!cfg.daily || cfg.daily.d !== today()) cfg.daily = { d: today(), best: 0 };
    cfg.daily.best = Math.max(cfg.daily.best, r);
  }
  save();
}

/* Laden */
export const canAdd = (id) =>
  isSlot(id) ? G.S.perks.length < cfg.slots : isCons(id) ? G.S.cons.length < cfg.cons : !G.S.rules.includes(id);

export function add(id) {
  const S = G.S;
  if (isSlot(id)) S.perks.push({ id, uid: ++S.uid, st: {} });
  else if (isCons(id)) S.cons.push(id);
  else S.rules.push(id);
  if (!cfg.seen.includes(id)) {
    cfg.seen.push(id);
    save();
  }
}

/** Kaufbare Ids: alles außer bereits besessenen Regel-/Ticketkarten. */
export const pool = () => Object.keys(D).filter((id) => !(PASS.includes(kindOf(id)) && G.S.rules.includes(id)));
/** n verschiedene Karten ziehen, gewichtet nach Seltenheit. */
export function drawCards(n, weights) {
  const p = pool(), out = [];
  while (out.length < n && p.length) {
    let t = G.rng() * p.reduce((a, id) => a + weights[rarity(id)], 0), k = 0;
    while (k < p.length - 1 && (t -= weights[rarity(p[k])]) >= 0) k++;
    out.push(p.splice(k, 1)[0]);
  }
  return out;
}

/** Nächster Fluch: erst wiederholen, wenn alle passenden dran waren. */
function drawCurse() {
  const S = G.S;
  const all = CURSES.filter((c) => !(c.id === 'nebel' && S.mode === 'hidden'));
  let left = all.filter((c) => !S.cursed.includes(c.id));
  if (!left.length) { S.cursed = []; left = all; }
  const c = left[Math.floor(G.rng() * left.length)];
  S.cursed.push(c.id);
  return c;
}

export const offerCount = () => 4 + count('r_laden');

export function prepareShop() {
  const S = G.S;
  S.nextBoss = S.round % 3 === 0 ? drawCurse() : null;
  S.phase = 'shop';
  S.reroll = START_REROLL;
  S.buys = 0;
  S.offers = drawCards(offerCount(), SHOP_WEIGHTS);
  S.pack = { cost: PACK_COST, choices: null, bought: false };
}

export function buy(id) {
  const S = G.S, d = D[id];
  if (S.money < d.c || !canAdd(id) || S.buys >= MAX_BUYS) return false;
  S.money -= d.c;
  S.buys++;
  add(id);
  S.offers[S.offers.indexOf(id)] = null;
  return true;
}

export function buyPack() {
  const S = G.S;
  if (S.money < S.pack.cost || S.buys >= MAX_BUYS || S.pack.bought) return false;
  S.money -= S.pack.cost;
  S.buys++;
  S.pack.bought = true;
  S.pack.choices = drawCards(3, PACK_WEIGHTS);
  return true;
}

export function reroll() {
  const S = G.S, c = rerollCost();
  if (S.money < c) return false;
  S.money -= c;
  S.reroll++;
  S.offers = drawCards(offerCount(), SHOP_WEIGHTS);
  return true;
}

/** Verkauf zum halben Preis. kind: 'p' Vorteil, 'r' Regel/Ticket, 'u' Verbrauch. Gibt die Id zurück. */
export function sell(kind, j, inRound) {
  const S = G.S;
  const arr = kind === 'p' ? S.perks : kind === 'r' ? S.rules : S.cons;
  const item = arr[j];
  const id = typeof item === 'string' ? item : item.id;
  S.money += Math.floor(D[id].c / 2);
  arr.splice(j, 1);
  G.hist = []; // ein Verkauf ist endgültig
  if (id === 't_fach' && inRound) {
    const k = S.hold.lastIndexOf(null);
    S.hold.splice(k >= 0 ? k : S.hold.length - 1, 1);
  }
  return id;
}

export function movePerk(j, dir) {
  const P = G.S.perks, k = j + dir;
  if (k < 0 || k >= P.length) return j;
  [P[j], P[k]] = [P[k], P[j]];
  return k;
}

/* Rückgängig: Schnappschüsse des Tischs. Sobald eine unbekannte Karte aufgedeckt oder
   gewertet wird, leert der Aufrufer G.hist, solche Züge bleiben endgültig. */
const UNDO_KEYS = ['cols', 'stock', 'waste', 'hold', 'passes', 'cons', 'money', 'w'];

export const checkpoint = () => G.hist.push(JSON.stringify(Object.fromEntries(UNDO_KEYS.map((k) => [k, G.S[k]]))));

export function undo() {
  if (!G.hist.length) return false;
  Object.assign(G.S, JSON.parse(G.hist.pop()), { sel: null, arm: null });
  return true;
}

/* Laufenden Run speichern und fortsetzen */
export const serializeRun = () =>
  JSON.stringify({ S: { ...G.S, sel: null, arm: null, busy: false }, rng: G.rng.state?.() });

/** Stellt einen gespeicherten Run her. false, wenn die Daten unbrauchbar sind. */
export function restoreRun(str) {
  try {
    const { S, rng } = JSON.parse(str);
    if (!MODES[S.mode] || !Array.isArray(S.cols)) return false;
    // Karten, die es nicht mehr gibt, weglassen statt den ganzen Run zu verlieren.
    const known = (id) => id in D;
    S.perks = S.perks.filter((p) => known(p.id));
    S.rules = S.rules.filter(known);
    S.cons = S.cons.filter(known);
    S.offers = S.offers.map((id) => (known(id) ? id : null));
    if (S.pack?.choices) S.pack.choices = S.pack.choices.filter(known);
    G.S = S;
    G.hist = [];
    G.rng = S.mode === 'daily' ? seeded('', rng) : Math.random;
    return true;
  } catch (e) {
    return false;
  }
}

export const saveRun = () => writeRun(!G.S || G.S.phase === 'over' ? null : serializeRun());
export const loadRun = () => restoreRun(readRun());
