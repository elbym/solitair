import { beforeEach, describe, expect, it } from 'vitest';
import { G } from '../src/game/state.js';
import { D, rarity } from '../src/game/cards.js';
import { chipVal, maxPasses } from '../src/game/rules.js';
import { evaluate } from '../src/game/scoring.js';
import { seeded } from '../src/game/util.js';
import {
  CURSES, SHOP_WEIGHTS, checkpoint, dealRound, drawCards, newRun, overBonus, prepareShop,
  restoreRun, scoreStack, serializeRun, settle, undo,
} from '../src/game/run.js';

const C = (r, s) => ({ r, s, up: true });
const curse = (id) => CURSES.find((c) => c.id === id);

beforeEach(() => {
  newRun('easy');
  G.rng = seeded('test');
});

describe('Rückgängig', () => {
  it('stellt Tisch und Verbrauchskarten wieder her, Auswahl wird verworfen', () => {
    dealRound();
    G.S.cons = ['c_joker'];
    const before = JSON.stringify(G.S.cols);
    checkpoint();
    G.S.cols[0].push(G.S.cols[1].pop());
    G.S.cons = [];
    expect(undo()).toBe(true);
    expect(JSON.stringify(G.S.cols)).toBe(before);
    expect(G.S.cons).toEqual(['c_joker']);
    expect(undo()).toBe(false);
  });

  it('Wertungen sind endgültig', () => {
    dealRound();
    checkpoint();
    scoreStack(0, 0);
    expect(undo()).toBe(false);
  });
});

describe('Speichern', () => {
  it('setzt den Tagesmodus mit demselben Zufall fort', () => {
    newRun('daily');
    prepareShop();
    const str = serializeRun();
    const next = [G.rng(), G.rng()];
    const offers = [...G.S.offers];
    newRun('easy');
    expect(restoreRun(str)).toBe(true);
    expect(G.S.offers).toEqual(offers);
    expect([G.rng(), G.rng()]).toEqual(next);
  });

  it('lehnt unbrauchbare Daten ab und lässt unbekannte Karten weg', () => {
    expect(restoreRun(null)).toBe(false);
    expect(restoreRun('{kaputt')).toBe(false);
    G.S.rules = ['r_frei', 'gibtsnicht'];
    restoreRun(serializeRun());
    expect(G.S.rules).toEqual(['r_frei']);
  });
});

describe('Bonus und Seltenheit', () => {
  it('belohnt doppeltes und fünffaches Ziel', () => {
    expect([199, 200, 499, 500].map((s) => overBonus(s, 100))).toEqual([0, 2, 2, 5]);
    Object.assign(G.S, { money: 0, w: 0, score: 300, target: 150 });
    expect(settle()).toBe('won');
    expect(G.S.money).toBe(3 + 2);
  });

  it('zieht verschiedene Karten, epische deutlich seltener', () => {
    const n = [0, 0, 0];
    for (let i = 0; i < 2000; i++) {
      const ids = drawCards(4, SHOP_WEIGHTS);
      expect(new Set(ids).size).toBe(4);
      ids.forEach((id) => n[rarity(id)]++);
    }
    const per = n.map((v, r) => v / Object.keys(D).filter((id) => rarity(id) === r).length);
    expect(per[0]).toBeGreaterThan(per[1]);
    expect(per[1]).toBeGreaterThan(per[2] * 2);
  });
});

describe('Flüche', () => {
  it('wiederholen sich erst, wenn alle dran waren', () => {
    const seen = CURSES.map(() => { G.S.round = 3; prepareShop(); return G.S.nextBoss.id; });
    expect(new Set(seen).size).toBe(CURSES.length);
  });

  it('Rotsperre, Dämpfer, Einbahnstraße', () => {
    G.S.boss = curse('rot');
    expect([chipVal(C(5, 1)), chipVal(C(5, 0))]).toEqual([0, 5]);
    G.S.boss = curse('daempf');
    expect(evaluate([C(5, 1), C(4, 0), C(3, 1)], true).x.mult).toBe(2);
    G.S.boss = curse('einbahn');
    expect(maxPasses()).toBe(0);
  });

  it('Nebel verdeckt, Verriegelt sperrt das Haltefach', () => {
    G.S.nextBoss = curse('nebel');
    dealRound();
    expect(G.S.cols[6].map((c) => c.up)).toEqual([false, false, false, false, false, false, true]);
    G.S.nextBoss = curse('sperre');
    dealRound();
    expect(G.S.hold).toEqual([]);
  });
});
