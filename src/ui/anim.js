import { G } from '../game/state.js';
import { D } from '../game/cards.js';
import { fmt, de } from '../game/util.js';
import { cfg } from '../storage.js';
import { unlock, tone } from './sound.js';

const $ = (s) => document.querySelector(s);
const MAX_MS = 2200; // Obergrenze der Schrittfolge bei normalem Tempo
let skip = null; // nächster Sprung, solange eine Wertung läuft

const praise = (n) => (n >= 50 ? 'Unfassbar! ' : n >= 25 ? 'Wahnsinn! ' : n >= 10 ? 'Stark! ' : '');

/**
 * Spielt die Wertungsschritte ab und ruft dann done(übersprungen). Jeder Schritt ist kürzer als der
 * vorige, die Anzeige wächst mit der Kettenlänge. rec = neuer Rekord.
 */
export function play(steps, x, rec, done) {
  const ov = $('#ov');
  let tm = null, k = 0, hits = 0;
  const grow = (n) => ov.style.setProperty('--heat', Math.min(1, n / 40));
  const end = (skipped) => {
    clearTimeout(tm);
    skip = null;
    ov.classList.remove('on', 'end', 'rec');
    done(skipped);
  };
  const finish = () => {
    clearTimeout(tm);
    grow(x.fires);
    $('#ovC').textContent = fmt(x.chips);
    $('#ovM').textContent = fmt(x.mult);
    $('#ovT').textContent = `${rec ? '★ Neuer Rekord! ' : praise(x.fires)}= ${de(x.total)} Punkte · ${x.fires} Auslösungen`;
    ov.classList.add('end');
    ov.classList.toggle('rec', rec);
    if (rec) [0, 2, 4].forEach((n) => tone(10 + n, 0.5));
    else tone(Math.min(14, hits + 1), 0.3);
    skip = () => end(true);
    tm = setTimeout(() => end(false), rec ? 1300 : cfg.speed ? 700 : 500);
  };
  unlock();
  grow(0);
  ov.classList.add('on');
  if (!cfg.speed) {
    finish();
    return;
  }
  const raw = steps.map((_, n) => Math.max(20, 280 * 0.94 ** n));
  const f = Math.min(1, MAX_MS / raw.reduce((a, b) => a + b, 0)) * cfg.speed;
  const tick = () => {
    const s = steps[k];
    $('#ovC').textContent = fmt(s.c);
    $('#ovM').textContent = fmt(s.m);
    $('#ovT').textContent = s.i >= 0 ? `${D[G.S.perks[s.i].id].n}: ${s.t}` : s.t;
    if (s.i >= 0) {
      tone(hits++);
      grow(hits);
      const el = $(`#rail [data-p="${s.i}"]`);
      if (el) {
        el.classList.remove('flash');
        void el.offsetWidth;
        el.classList.add('flash');
        el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    }
    tm = setTimeout(k + 1 >= steps.length ? finish : tick, raw[k] * f);
    k++;
  };
  skip = finish;
  tick();
}

export function initAnim() {
  // Ein Tipp irgendwohin überspringt. Der Klick wird geschluckt, damit er nicht zugleich
  // etwas darunter auslöst (z. B. einen Kauf im gerade geöffneten Laden).
  document.addEventListener('click', (e) => {
    if (!skip) return;
    e.stopPropagation();
    e.preventDefault();
    skip();
  }, true);
}
