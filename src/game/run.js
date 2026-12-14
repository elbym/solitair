import { G } from './state.js';
import { D, PASS, kindOf, isSlot, isCons } from './cards.js';
import { has, count } from './rules.js';
import { seeded, shuffle, today } from './util.js';
import { cfg, save } from '../storage.js';

export const CURSES = [
  { id: 'rev', n: 'Umgekehrt', d: 'Karten werden aufsteigend angelegt, leere Spalten nehmen nur Asse.' },
  { id: 'kopf', n: 'Kopfsteuer', d: 'Bildkarten geben 0 Chips.' },
  { id: 'geiz', n: 'Geiz', d: 'Nur 2 Wertungen in dieser Runde.' },
  { id: 'stumm', n: 'Schweigen', d: 'Deine erste Vorteilskarte ist deaktiviert.' },
];

export const MODES = {
  easy: { n: 'Einfaches Stapeln', d: 'Alle Karten liegen offen. Der Standard.' },
  hidden: { n: 'Verdeckte Karten', d: 'Wie Klondike: Jede Runde beginnt mit verdeckten Karten, die aufgedeckt werden müssen.' },
  half: { n: 'Halbes Deck', d: 'Nur ♠ und ♥: weniger Karten, weniger Stapelmöglichkeiten.' },
  noten: { n: 'Keine Zehner', d: 'Ohne 10er. In jeder Farbe entsteht eine Lücke, Schalter werden wichtig.' },
  daily: { n: 'Täglich', d: 'Gleiches Mischen und gleicher Laden für alle an einem Tag. Ein Rekord pro Tag.' },
};

/** Rundenziel: 120 × 1,5^(r-1), Boss-Runden (jede 3.) ×1,25, auf 10 gerundet. */
export const targetFor = (r) => Math.round((120 * Math.pow(1.5, r - 1) * (r % 3 === 0 ? 1.25 : 1)) / 10) * 10;
export const BOSS_DEFEATED_ROUND = 9;
export const MAX_BUYS = 4;
export const PACK_COST = 5;
export const START_MONEY = 6;
export const START_REROLL = 4;

export const rerollCost = () => Math.max(1, G.S.reroll - (has('t_rabatt') ? 2 : 0));
export const holdN = () => 1 + count('t_fach');

export function newRun(mode) {
  G.rng = mode === 'daily' ? seeded('stapelkette-' + today()) : Math.random;
  G.S = {
    mode, round: 1, money: START_MONEY,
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
  const deck = [];
  const suits = S.mode === 'half' ? [0, 1] : [0, 1, 2, 3];
  for (const s of suits) for (let r = 1; r <= 13; r++) if (!(S.mode === 'noten' && r === 10)) deck.push({ r, s, up: false });
  shuffle(deck);
  const sizes = deck.length < 40 ? [1, 1, 2, 2, 3, 3, 4] : [1, 2, 3, 4, 5, 6, 7];
  const allUp = S.mode !== 'hidden';
  S.cols = sizes.map((n) => {
    const c = deck.splice(0, n);
    c.forEach((x, i) => (x.up = allUp || i === n - 1));
    return c;
  });
  S.stock = deck;
  S.waste = [];
  S.hold = Array(holdN()).fill(null);
  S.passes = 0;
  S.score = 0;
  S.boss = S.nextBoss;
  S.target = targetFor(S.round);
  S.w = 3 + count('r_zug') - (S.boss?.id === 'geiz' ? 1 : 0) + (S.boss && has('t_boss') ? 1 : 0);
  if (has('t_treue')) S.money += 2;
  S.sel = null;
  S.arm = null;
  S.first = false;
}

/** Nach einer Wertung: 'won' (Laden vorbereitet), 'lost' oder null (weiterspielen). */
export function settle() {
  const S = G.S;
  if (S.score >= S.target) {
    const base = S.boss ? 5 : 3;
    const left = S.w;
    const int = Math.min(has('t_zins') ? 10 : 5, Math.floor(S.money / 5));
    S.pay = [`Runde ${S.round} geschafft: +${base} €`, left ? `Übrige Wertungen: +${left} €` : '', int ? `Zinsen: +${int} €` : ''].filter(Boolean);
    S.money += base + left + int;
    if (S.round === BOSS_DEFEATED_ROUND) S.pay.unshift('Der König ist besiegt. Ab jetzt geht es endlos weiter.');
    S.round++;
    record();
    prepareShop();
    return 'won';
  }
  if (S.w <= 0) {
    record();
    return 'lost';
  }
  return null;
}

export function record() {
  const r = G.S.round - 1;
  cfg.best = Math.max(cfg.best, r);
  if (G.S.mode === 'daily') {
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
export const offerCount = () => 4 + count('r_laden');

export function prepareShop() {
  const S = G.S;
  S.nextBoss = S.round % 3 === 0 ? CURSES[Math.floor(G.rng() * CURSES.length)] : null;
  S.reroll = START_REROLL;
  S.buys = 0;
  S.offers = shuffle(pool()).slice(0, offerCount());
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
  S.pack.choices = shuffle(pool()).slice(0, 3);
  return true;
}

export function reroll() {
  const S = G.S, c = rerollCost();
  if (S.money < c) return false;
  S.money -= c;
  S.reroll++;
  S.offers = shuffle(pool()).slice(0, offerCount());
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
