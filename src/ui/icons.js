import { D, desc, rarity, RARITY } from '../game/cards.js';
import { RK, red } from '../game/util.js';
import { cfg } from '../storage.js';

// Alle Symbole im 24er-Raster, Linien in currentColor. Klasse f = gefüllt, l = Zitrone.
const svg = (body, cls = 'ic') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;

const CROWN = '<path d="M4 18V7l4.5 4L12 5l3.5 6L20 7v11z"/>';

/** Je Karten-Id: [Symbol, Kurzwert]. Kurzwert: „+5“ = Chips, „+2×“ = Mult dazu, „×2“ = Mult mal. */
const CARD = {
  rot: ['<rect x="7" y="2.5" width="10" height="19" rx="5"/><circle class="f" cx="12" cy="7.5" r="2.2"/><path d="M12 12h0M12 16.5h0"/>', '+5'],
  schwarz: ['<path class="f" d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/>', '+5'],
  hof: [CROWN, '+2×'],
  ass: ['<rect x="5" y="2.5" width="14" height="19" rx="2.5"/><path d="M9 16l3-8 3 8M10 13.5h4"/>', '×1,5'],
  gerade: ['<path d="M4 9h16M4 15h16"/>', '+1×'],
  ungerade: ['<path d="M4 9h16M4 15h16M16 4 8 20"/>', '+6'],
  lang: ['<path d="M8 2.5v19M16 2.5v19M8 7h8M8 12h8M8 17h8"/>', '+2×'],
  koenig: ['<path d="M7 15V6l3 2.5L12 5l2 3.5L17 6v9zM4 20h16"/>', '×2'],
  kurz: ['<circle cx="7" cy="18" r="2.8"/><circle cx="17" cy="18" r="2.8"/><path d="M8.5 15.5 16 3M15.5 15.5 8 3"/>', '+30'],
  wachstum: ['<path d="M12 21v-9M12 13c0-4-3-7-8-7 0 4.5 3 7 8 7zM12 10c0-4 3-6.5 8-6.5 0 4.5-3 6.5-8 6.5z"/>', '+0×'],
  lotto: ['<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M8.5 8.5h0M15.5 8.5h0M12 12h0M8.5 15.5h0M15.5 15.5h0"/>', '×3'],
  spar: ['<path d="M7 8v10a3 3 0 0 0 3 3h4a3 3 0 0 0 3-3V8M5.5 4h13v4h-13zM10 14h4"/>', '+2\u00a0€'],
  karo: ['<path class="f" d="M12 2.5 19.5 12 12 21.5 4.5 12z"/>', '+1 €'],
  domino: ['<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M6.5 12h11M12 7.3h0M10 15.5h0M14 18.5h0"/>', '+8'],
  echo: ['<circle class="f" cx="5.5" cy="12" r="2"/><path d="M10 8a6 6 0 0 1 0 8M14 5a10 10 0 0 1 0 14M18 2.5a15 15 0 0 1 0 19"/>', 'nochmal'],
  funke: ['<path class="f" d="M13.5 2.5 5 13.5h5.5L9.5 21.5 19 10h-6z"/>', '+1×'],
  spiegel: ['<path d="M12 3v18M9 7 3.5 17H9zM15 7l5.5 10H15z"/>', 'Kopie'],
  verst: ['<path d="M4.5 20v-4M9.5 20v-8M14.5 20V8M19.5 20V4"/>', '+0,3×'],
  ketten: ['<path d="M10 14a4 4 0 0 0 5.7 0l3.5-3.5a4 4 0 0 0-5.7-5.7L12 6.3M14 10a4 4 0 0 0-5.7 0l-3.5 3.5a4 4 0 0 0 5.7 5.7l1.5-1.5"/>', 'Finale'],
  r_farbe: ['<circle cx="12" cy="12" r="8.5"/><path class="f" d="M12 3.5a8.5 8.5 0 0 1 0 17z"/>'],
  r_trepp: ['<path d="M3.5 20H9v-5h5v-5h5V4.5"/>'],
  r_ass: ['<path d="M6 21 12 3l6 18M8.5 14h7"/>'],
  r_frei: ['<rect x="5" y="2.5" width="14" height="19" rx="2.5" stroke-dasharray="3.5 3"/><path d="M12 9v6M9 12h6"/>'],
  r_zug: ['<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>'],
  r_stock: ['<path d="M19.5 12a7.5 7.5 0 1 1-2.5-5.5M17.5 2.5v4.5H13"/>'],
  r_laden: ['<path d="M3.5 10h17L18 4H6zM5.5 10v10.5h13V10M10 20.5V15h4v5.5"/>'],
  t_zins: ['<path d="M6 18.5 18 5.5"/><circle cx="7.5" cy="7.5" r="2.8"/><circle cx="16.5" cy="16.5" r="2.8"/>'],
  t_treue: ['<path d="M12 20.5S3.5 15 3.5 9A4.3 4.3 0 0 1 12 7.5 4.3 4.3 0 0 1 20.5 9c0 6-8.5 11.5-8.5 11.5z"/>'],
  t_rabatt: ['<path d="M3.5 3.5H12l8.5 8.5-8.5 8.5L3.5 12zM8 8h0"/>'],
  t_fach: ['<rect x="3" y="6" width="8" height="12" rx="2"/><rect x="13.5" y="6" width="8" height="12" rx="2"/>'],
  t_boss: ['<path d="M4 15V5l4.5 3.5L12 3.5l3.5 5L20 5v10zM4 20h16"/>'],
  c_joker: ['<path class="f" d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.6L12 17.4l-5.9 3.2 1.2-6.6L2.5 9.4l6.6-.9z"/>', 'Joker'],
  c_auf: ['<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle class="f" cx="12" cy="12" r="2.8"/>', 'sehen'],
  c_zug: ['<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>', '+1 Zug'],
  c_geld: ['<circle cx="9" cy="9" r="6"/><path d="M17.5 9.5A6 6 0 1 1 9.5 17.5"/>', 'Geld'],
  s_up: ['<path d="M12 20.5v-16M5.5 11 12 4.5 18.5 11"/>', 'Wert +1'],
  s_down: ['<path d="M12 3.5v16M5.5 13l6.5 6.5 6.5-6.5"/>', 'Wert −1'],
  s_farbe: ['<path d="M4 8h15l-4.5-4.5M20 16H5l4.5 4.5"/>', 'Farbe'],
};

const UI = {
  crown: CROWN,
  gear: '<path d="M4 7h9M18 7h2M4 17h2M11 17h9"/><circle cx="15.5" cy="7" r="2.5"/><circle cx="8.5" cy="17" r="2.5"/>',
  undo: '<path d="M8.5 4 4 8.5 8.5 13M4 8.5h10a6 6 0 0 1 0 12H9"/>',
  again: '<path d="M19.5 12a7.5 7.5 0 1 1-2.5-5.5M17.5 2.5v4.5H13"/>',
  gift: '<path d="M4 11h16v9.5H4zM3 7h18v4H3zM12 7v13.5M12 7C9 7 7 5.5 8 4s3.5 0 4 3c.5-3 3-4.5 4-3s-1 3-4 3z"/>',
  // Spielmodi
  easy: '<rect x="4" y="2.5" width="12" height="15" rx="2"/><path d="M8 21.5h10a2 2 0 0 0 2-2V7"/>',
  hidden: '<path d="M3 4l18 16M9.5 5.3A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3 3.8M6 7.5A16 16 0 0 0 2 12s3.5 7 10 7a10 10 0 0 0 4-.8"/>',
  half: '<rect x="5" y="2.5" width="14" height="19" rx="2.5"/><path class="f" d="M5 12h14v7a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 5 19z"/>',
  noten: '<path d="M5 8l3-2v12M3 21 21 3"/><ellipse cx="15.5" cy="13" rx="3.5" ry="5.5"/>',
  daily: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 2.5V7M16 2.5V7M12 15h0"/>',
};
export const ui = (id) => svg(UI[id]);
export const icon = (id) => svg(CARD[id]?.[0] ?? '<circle cx="12" cy="12" r="8"/>');

const num = (v) => v.toLocaleString('de-DE');
const short = (id, st) => (id === 'wachstum' ? `+${num(st?.v || 0)}×` : CARD[id]?.[1] ?? '');

/** Kompakte Kachel einer Karte. p = { id, st? }, attrs = data-Attribute, cls = Zusatzklassen. */
export const tile = (p, attrs, cls = '') => {
  const v = short(p.id, p.st);
  return `<button class="tile ${D[p.id].k} ${cls}" ${attrs} aria-label="${D[p.id].n}: ${desc(p)}">${icon(p.id)}${v ? `<span>${v}</span>` : ''}</button>`;
};

export const badge = (id) => (rarity(id) ? `<em class="rar">${'★'.repeat(rarity(id))} ${RARITY[rarity(id)]}</em>` : '');

/* Spielkarten: Farbsymbole als SVG, weil iOS ♥ und Co. sonst als Emoji zeichnet. */
const SUIT = [
  'M12 2C9 7 3 9.5 3 14.5a4.5 4.5 0 0 0 7.5 3.3L9 22h6l-1.5-4.2a4.5 4.5 0 0 0 7.5-3.3C21 9.5 15 7 12 2z',
  'M12 21.5S2.5 15.5 2.5 8.8A5 5 0 0 1 12 6.5a5 5 0 0 1 9.5 2.3c0 6.7-9.5 12.7-9.5 12.7z',
  'M12 1.5 20 12l-8 10.5L4 12z',
  'M12 2a4.6 4.6 0 0 0-3.9 7.1A4.6 4.6 0 1 0 10.6 17L9 22h6l-1.6-5a4.6 4.6 0 1 0 2.5-7.9A4.6 4.6 0 0 0 12 2z',
];
const suit = (s) => `<svg class="su" viewBox="0 0 24 24" aria-hidden="true"><path d="${SUIT[s]}"/></svg>`;

// Bube: Federhut, Dame: Fächer aus Zitronenscheiben, König: Krone
const COURT = {
  11: '<path class="l" d="M15 11C17 4 23 2 28 4c0 6-5 10-11 11z"/><path d="M8 26c0-9 4-14 12-14s12 5 12 14z"/><path d="M2 27c10-4 26-4 36 0-5 8-31 8-36 0z"/><path class="l" d="M8.2 22h23.6v3H8.2z"/>',
  12: '<path d="M2 25a18.5 18.5 0 0 1 36 0L22 36h-4z"/><path class="l" d="m18.5 32-12.5-9a14 14 0 0 1 5-7zM19.3 31l-6-16a14 14 0 0 1 6-1.7zM20.7 31V13.3a14 14 0 0 1 6 1.7zM21.5 32 29 16a14 14 0 0 1 5 7z"/>',
  13: '<path d="M4 32 2 12l10 8 8-14 8 14 10-8-2 20z"/><path class="l" d="M5 27h30l-.4 4H5.4z"/><circle class="l" cx="20" cy="20" r="2.5"/>',
};
const court = (r) => `<svg class="ct" viewBox="0 0 40 40" aria-hidden="true">${COURT[r]}</svg>`;

/* Vorderseite „Klassisch“: Symbole angeordnet wie auf einem echten Blatt, Karte = 100 × 140. */
const L = 28, M = 50, R = 72;
const both = (...ys) => ys.flatMap((y) => [[L, y], [R, y]]);
const SIX = both(36, 70, 104), EIGHT = both(36, 58.7, 81.3, 104);
const PIPS = {
  2: [[M, 36], [M, 104]], 3: [[M, 36], [M, 70], [M, 104]], 4: both(36, 104), 5: [...both(36, 104), [M, 70]],
  6: SIX, 7: [...SIX, [M, 53]], 8: [...SIX, [M, 53], [M, 87]], 9: [...EIGHT, [M, 70]], 10: [...EIGHT, [M, 47.3], [M, 92.7]],
};
const pip = (s, x, y, size) => `<path d="${SUIT[s]}" transform="translate(${x} ${y}) scale(${(y > 70 ? -size : size) / 24}) translate(-12 -12)"/>`;
function classic({ r, s }) {
  let body;
  if (r === 1) body = pip(s, M, 70, 42);
  else if (r < 11) body = PIPS[r].map(([x, y]) => pip(s, x, y, 18)).join('');
  else {
    const half = `${pip(s, 29, 39, 10)}<g transform="translate(34 34) scale(.8)">${COURT[r]}</g>`;
    body = `<g fill="none" stroke="currentColor"><rect x="19" y="29" width="62" height="82" rx="3" stroke-width="1.6"/><path d="M19 70h62" stroke-width="1.2"/></g>${half}<g transform="rotate(180 50 70)">${half}</g>`;
  }
  return `<svg class="full" viewBox="0 0 100 140" aria-hidden="true">${body}</svg>`;
}

/* Vorderseite „Pixel“: Textraster, aus denen pixel() SVG-Pfade baut. # = Kartenfarbe, o = Zitrone. */
const PX = {
  A: '.###. #...# #...# ##### #...# #...# #...#', B: '####. #...# #...# ####. #...# #...# ####.',
  D: '####. #...# #...# #...# #...# #...# ####.', K: '#...# #..#. #.#.. ##... #.#.. #..#. #...#',
  2: '.###. #...# ....# ...#. ..#.. .#... #####', 3: '.###. #...# ....# ..##. ....# #...# .###.',
  4: '...#. ..##. .#.#. #..#. ##### ...#. ...#.', 5: '##### #.... ####. ....# ....# #...# .###.',
  6: '.###. #.... #.... ####. #...# #...# .###.', 7: '##### ....# ...#. ..#.. ..#.. ..#.. ..#..',
  8: '.###. #...# #...# .###. #...# #...# .###.', 9: '.###. #...# #...# .#### ....# ....# .###.',
  10: '.#...###. ##..#...# .#..#...# .#..#...# .#..#...# .#..#...# ###..###.',
};
const PX_SUIT = [
  '...#... ..###.. .#####. ####### ####### ##.#.## ..###..',
  '.##.##. ####### ####### ####### .#####. ..###.. ...#...',
  '...#... ..###.. .#####. ####### .#####. ..###.. ...#...',
  '..###.. ..###.. ####### ####### ##.#.## ...#... ..###..',
];
const PX_COURT = {
  11: '........oo.. .......ooo.. ...####oo... ..######o... ..#######... ..#######... ..ooooooo... ############ .##########.',
  12: '...######... .##########. ############ #oo##oo##oo# .#oo#oo#oo#. ..#o#oo#o#.. ...#oooo#... ....#oo#.... .....##.....',
  13: '#....##....# ##...##...## ##..####..## ###.####.### ############ ############ #####oo##### ############ oooooooooooo ############',
};
function pixel(map, cls = 'px') {
  const rows = map.split(' ');
  const path = (ch) => rows.flatMap((row, y) => [...row].map((p, x) => (p === ch ? `M${x} ${y}h1v1h-1z` : ''))).join('');
  return `<svg class="${cls}" viewBox="0 0 ${rows[0].length} ${rows.length}" shape-rendering="crispEdges" aria-hidden="true"><path d="${path('#')}"/><path class="l" d="${path('o')}"/></svg>`;
}

/** Wählbare Vorderseiten: Id (Farben in style.css, Klasse f-Id) → Name. */
export const FACES = { limonade: 'Limonade', pur: 'Pur', klassisch: 'Klassisch', vierfarbig: 'Vierfarbig', pixel: 'Pixel' };
export const faceCls = (c, f = cfg.face) => `${red(c) ? ' red' : ''} f-${f} s${c.s}`;
/** Inhalt einer offenen Karte (kein Joker). Wert und Symbol stehen immer oben links, weil Stapel nur diesen Streifen zeigen. */
export function face(c, f = cfg.face) {
  const { r, s } = c;
  if (f === 'pixel') return `<span class="r" role="img" aria-label="${RK[r]}">${pixel(PX[RK[r]])}${pixel(PX_SUIT[s])}</span>${pixel(r > 10 ? PX_COURT[r] : PX_SUIT[s], 'ct')}`;
  const idx = `<span class="r">${RK[r]}${suit(s)}</span>`;
  const big = r > 10 ? court(r) : `<span class="s">${suit(s)}</span>`;
  return idx + big + (f === 'klassisch' ? `${classic(c)}<span class="r end" aria-hidden="true">${RK[r]}${suit(s)}</span>` : '');
}
