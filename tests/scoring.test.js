import { describe, it, expect, beforeEach } from 'vitest';
import { G } from '../src/game/state.js';
import { evaluate } from '../src/game/scoring.js';
import { canOn, runOk, emptyOk, chipVal } from '../src/game/rules.js';
import { newRun, dealRound, targetFor, sell } from '../src/game/run.js';
import { seeded } from '../src/game/util.js';

const perks = (...ids) => ids.map((id, i) => ({ id, uid: i, st: {} }));
const C = (r, s) => ({ r, s, up: true });

beforeEach(() => {
  G.rng = seeded('test');
  newRun('easy');
});

describe('Wertung', () => {
  it('ohne Vorteilskarten: Chips × Kartenanzahl', () => {
    const { x } = evaluate([C(13, 1), C(12, 0), C(11, 2)], true);
    expect(x.chips).toBe(30);
    expect(x.mult).toBe(3);
    expect(x.total).toBe(90);
  });

  it('Kettenreaktion über neun Vorteilskarten (Referenzwert aus dem Prototyp)', () => {
    G.S.perks = perks('rot', 'echo', 'domino', 'domino', 'funke', 'verst', 'spiegel', 'ketten', 'wachstum');
    const { x } = evaluate([C(13, 1), C(12, 0), C(11, 2), C(10, 3), C(9, 1)], false);
    expect(x.fires).toBe(15);
    expect(x.total).toBe(7069);
  });

  it('Vorschau (dry) verändert keinen dauerhaften Zustand', () => {
    G.S.perks = perks('wachstum');
    const cards = [C(13, 1), C(12, 0), C(11, 1), C(10, 0), C(9, 1)];
    evaluate(cards, true);
    expect(G.S.perks[0].st.v).toBeUndefined();
    evaluate(cards, false);
    expect(G.S.perks[0].st.v).toBe(1);
  });

  it('Rückfunke reagiert nach links, Domino nach rechts', () => {
    // rot (1) löst aus → Domino (2) reagiert auf links, Rückfunke (0) auf rechts
    G.S.perks = perks('funke', 'rot', 'domino');
    const { x } = evaluate([C(5, 1)], true);
    expect(x.fires).toBe(3);
    expect(x.chips).toBe(5 + 5 + 8);
    expect(x.mult).toBe(2);
  });

  it('Lange Domino-Reihen laufen komplett durch (mehr Slots = längere Ketten)', () => {
    G.S.perks = perks('rot', ...Array(19).fill('domino'));
    const { x } = evaluate([C(5, 1)], true);
    expect(x.fires).toBe(20);
    expect(x.chips).toBe(5 + 5 + 19 * 8);
  });

  it('Boss "Schweigen" deaktiviert die erste Karte', () => {
    G.S.perks = perks('rot');
    G.S.boss = { id: 'stumm' };
    const { x } = evaluate([C(5, 1)], true);
    expect(x.fires).toBe(0);
  });

  it('Joker gibt 0 Chips und löst keine card-Hooks aus', () => {
    G.S.perks = perks('schwarz');
    const { x } = evaluate([{ r: 0, s: -1, up: true, wild: true }], true);
    expect(x.chips).toBe(0);
    expect(x.fires).toBe(0);
  });
});

describe('Regeln', () => {
  it('absteigend, abwechselnde Farben', () => {
    expect(canOn(C(9, 0), C(8, 1))).toBe(true);
    expect(canOn(C(9, 0), C(8, 3))).toBe(false);
    expect(canOn(C(9, 0), C(10, 1))).toBe(false);
  });
  it('Treppauf erlaubt aufsteigend, Farbenblind gleiche Farben', () => {
    G.S.rules = ['r_trepp', 'r_farbe'];
    expect(canOn(C(9, 0), C(10, 3))).toBe(true);
  });
  it('Fluch "Umgekehrt"', () => {
    G.S.boss = { id: 'rev' };
    expect(canOn(C(9, 0), C(10, 1))).toBe(true);
    expect(emptyOk(C(1, 0))).toBe(true);
    expect(emptyOk(C(13, 0))).toBe(false);
  });
  it('runOk prüft die ganze Folge', () => {
    expect(runOk([C(13, 0), C(12, 1), C(11, 0)], 0)).toBe(true);
    expect(runOk([C(13, 0), C(12, 1), C(10, 0)], 0)).toBe(false);
  });
  it('Chipwerte', () => {
    expect(chipVal(C(1, 0))).toBe(11);
    expect(chipVal(C(12, 0))).toBe(10);
    G.S.boss = { id: 'kopf' };
    expect(chipVal(C(12, 0))).toBe(0);
  });
});

describe('Run', () => {
  it('Ziele steigen, Boss-Runden sind schwerer', () => {
    expect(targetFor(1)).toBe(150);
    expect(targetFor(2)).toBe(280);
    expect(targetFor(3)).toBe(640);
  });
  it('Modi teilen passend aus', () => {
    dealRound();
    expect(G.S.cols.flat().length + G.S.stock.length).toBe(52);
    newRun('half');
    dealRound();
    expect(G.S.cols.flat().length + G.S.stock.length).toBe(26);
    newRun('noten');
    dealRound();
    expect([...G.S.cols.flat(), ...G.S.stock].some((c) => c.r === 10)).toBe(false);
  });
  it('Verkauf von "Zweites Fach" in der Runde behält eine geparkte Karte', () => {
    G.S.rules = ['t_fach'];
    dealRound();
    G.S.hold[0] = C(5, 1);
    sell('r', 0, true);
    expect(G.S.hold).toEqual([C(5, 1)]);
  });
});
