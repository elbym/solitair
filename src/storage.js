// Persistente Einstellungen in localStorage. Zugriffe immer in try/catch,
// weil localStorage fehlen oder werfen kann (privater Modus, Sandbox).
const KEY = 'stapelkette.v1';

export const cfg = {
  slots: 10, // Vorteilskarten-Slots (Original: 5)
  cons: 3, // Slots für Power- und Schalterkarten
  speed: 1, // Animationsfaktor; 0 = sofort
  best: 0, // Rekord in geschafften Runden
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
