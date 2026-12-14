import { G } from '../game/state.js';
import { D } from '../game/cards.js';
import { fmt, de } from '../game/util.js';
import { cfg } from '../storage.js';

const $ = (s) => document.querySelector(s);
let tm = null;
let fin = null;

/** Spielt die Wertungsschritte ab (Chips × Mult, blinkende Vorteilskarte) und ruft dann done(). */
export function play(steps, x, done) {
  const ov = $('#ov');
  let k = 0;
  fin = () => {
    clearTimeout(tm);
    $('#ovC').textContent = fmt(x.chips);
    $('#ovM').textContent = fmt(x.mult);
    $('#ovT').textContent = `= ${de(x.total)} Punkte · ${x.fires} Auslösungen`;
    fin = null;
    tm = setTimeout(() => {
      ov.classList.remove('on');
      done();
    }, cfg.speed ? 900 : 500);
  };
  ov.classList.add('on');
  if (!cfg.speed) {
    fin();
    return;
  }
  const dt = Math.max(28, Math.min(300, 3200 / steps.length)) * cfg.speed;
  const tick = () => {
    const s = steps[k++];
    $('#ovC').textContent = fmt(s.c);
    $('#ovM').textContent = fmt(s.m);
    $('#ovT').textContent = s.i >= 0 ? `${D[G.S.perks[s.i].id].n}: ${s.t}` : s.t;
    if (s.i >= 0) {
      const el = $(`#rail [data-p="${s.i}"]`);
      if (el) {
        el.classList.remove('flash');
        void el.offsetWidth;
        el.classList.add('flash');
        el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    }
    if (k >= steps.length) fin();
    else tm = setTimeout(tick, dt);
  };
  tick();
}

export function initAnim() {
  $('#skip').addEventListener('click', () => fin && fin());
}
