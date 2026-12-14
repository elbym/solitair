import { beforeEach, expect, test } from 'vitest';
import { G } from '../src/game/state.js';
import { targets } from '../src/game/rules.js';

const c = (r, s) => ({ r, s, up: true });

beforeEach(() => {
  // Spalten: ♠8, ♥7, ♣8, leer
  G.S = { rules: [], perks: [], boss: null, cols: [[c(8, 0)], [c(7, 1)], [c(8, 3)], []] };
});

test('targets findet alle passenden Spalten ohne die Herkunft', () => {
  expect(targets(c(7, 1), 1)).toEqual([0, 2]);
  expect(targets(c(7, 1), 0)).toEqual([2]);
  expect(targets(c(6, 0))).toEqual([1]);
  expect(targets(c(2, 0))).toEqual([]);
});

test('leere Spalte zählt nur für Könige oder mit Freier Platz', () => {
  expect(targets(c(13, 0))).toEqual([3]);
  G.S.rules = ['r_frei'];
  expect(targets(c(2, 0))).toEqual([3]);
});
