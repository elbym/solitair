// Persistente Einstellungen in localStorage. Zugriffe immer in try/catch,
// weil localStorage fehlen oder werfen kann (privater Modus, Sandbox).
const KEY = 'stapelkette.v1';
const RUN_KEY = 'stapelkette.run.v1'; // laufender Run, siehe serializeRun in run.js

export const cfg = {
  slots: 10, // Vorteilskarten-Slots (Original: 5)
  cons: 3, // Slots für Power- und Schalterkarten
  sound: false, // Töne bei der Wertung
  face: 'limonade', // Kartenvorderseite, siehe FACES in ui/icons.js
  back: 'zitronen', // Kartenrückseite, siehe BACKS in modals.js
  speed: 1, // Animationsfaktor; 0 = sofort
  best: 0, // Rekord in geschafften Runden
  bestScore: 0, // beste einzelne Wertung
  bestChain: 0, // meiste Auslösungen in einer Wertung
  seen: [], // Solidex: Ids gekaufter Karten
  daily: null, // { d: 'YYYY-MM-DD', best: n }
};

try {
  Object.assign(cfg, JSON.parse(localStorage.getItem(KEY) || '{}'));
} catch (e) {
  /* ohne Speicher weiterspielen */
}

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(cfg));
  } catch (e) {
    /* ignorieren */
  }
}

/** Gespeicherter Run als String oder null. */
export function readRun() {
  try {
    return localStorage.getItem(RUN_KEY);
  } catch (e) {
    return null;
  }
}

/** Run speichern; null löscht ihn. */
export function writeRun(str) {
  try {
    if (str === null) localStorage.removeItem(RUN_KEY);
    else localStorage.setItem(RUN_KEY, str);
  } catch (e) {
    /* ignorieren */
  }
}
