// Плагін процесу «Осадка». Зразок для нових процесів — див. src/processes/README.md
import { t, L } from '../i18n.js';
import { MATERIALS, LUBRICANTS, PRESSES, COAL } from '../sim/materials.js';
import { simulateUpsetting } from '../sim/upsetting.js';
import { PressView } from '../card/pressView.js';
import { drawForce } from '../card/chart.js';

export default {
  id: 'upsetting',
  building: 'forge',
  unit: 'pc',
  cycle: 1.3, // реальних секунд (при 1×) на одну поковку в серії
  name: { uk: 'Осадка', en: 'Upsetting', de: 'Stauchen' },

  defaults(tpl, game) {
    const u = tpl.upsetting;
    return { material: tpl.material, partD: u.partD, partH: u.partH, maxTemp: u.maxTemp,
      d0: u.stock[Math.min(1, u.stock.length - 1)], T0: 1100, lube: 'dry',
      press: game.has('hydro') ? 'hydro' : 'screw', v: game.has('hydro') ? 30 : 550 }; // гвинтовий 400…700 мм/с
  },

  controls(p, tpl, game) {
    const mat = MATERIALS[p.material], f = mat.forge;
    const V = Math.PI * p.partD ** 2 / 4 * p.partH, h0 = V / (Math.PI * p.d0 ** 2 / 4);
    const pr = PRESSES[p.press];
    p.v = Math.min(pr.vMax, Math.max(pr.vMin, p.v));
    return [
      { type: 'spec', lines: [
        `${t('part')}: <b>⌀${p.partD} × ${p.partH} mm</b>`,
        p.maxTemp != null ? `<span class="hl">T ≤ ${p.maxTemp} °C</span>` : '',
        `${t('billetH')}: <b>${h0.toFixed(1)} mm</b> · ${t('slender')} = <b class="${h0 / p.d0 > 2.5 ? 'bad' : ''}">${(h0 / p.d0).toFixed(2)}</b>`,
        `<span class="muted">${L(mat.name)}: ${f.Tmin}…${f.Tmax} °C</span>`] },
      { type: 'seg', name: 'd0', label: t('stockD'), options: tpl.upsetting.stock.map(d => [d, '⌀' + d]) },
      { type: 'range', name: 'T0', label: t('temp'), min: 20, max: Math.round(f.Tmelt + 40), step: 10, unit: ' °C', live: true },
      { type: 'seg', name: 'lube', label: t('lube'), options: Object.entries(LUBRICANTS).filter(([, l]) => !l.wireOnly).map(([k, l]) => [k, L(l.name), l.research && !game.has(l.research)]) },
      { type: 'seg', name: 'press', label: t('press'), options: Object.entries(PRESSES).map(([k, x]) => [k, L(x.name), x.research && !game.has(x.research)]) },
      { type: 'range', name: 'v', label: t('ramSpeed'), min: pr.vMin, max: pr.vMax, step: 5 }
    ];
  },

  simulate: (p) => simulateUpsetting(p),
  View: PressView,

  chart(cv, res, upto, p) { drawForce(cv, res, upto, { x: t('stroke'), y: t('force'), press: res ? L(PRESSES[p.press].name) : '', empty: t('noTrial') }); },

  economics(res) {
    return { unitCost: res.metalCost + res.energyCost + 3, coalPerUnit: res.coalKg, scrapRate: 0.02 + (100 - res.quality) / 400, trialCost: res.metalCost };
  },

  kv(res) {
    return [[t('peakF'), (res.Fpeak / 1e6).toFixed(2) + ' MN'], [t('strain'), res.epsTotal.toFixed(2)], [t('startT'), Math.round(res.Tstart) + ' °C'], [t('endT'), Math.round(res.Tend) + ' °C'],
      [t('work'), (res.W / 1000).toFixed(1) + ' kJ'], ['h / ⌀', `${res.hFinal.toFixed(1)} / ${res.dFinal.toFixed(1)} mm`], [t('coal'), res.coalKg.toFixed(2) + ' kg']];
  },

  /** Короткий опис вимог замовлення для списку */
  orderSpec(tpl) {
    const u = tpl.upsetting;
    return [`⌀${u.partD} × ${u.partH} mm`, u.maxTemp != null ? `T ≤ ${u.maxTemp} °C` : ''].filter(Boolean);
  },

  validate(o) {
    const u = o.upsetting || {};
    if (!(u.partD > 5 && u.partH > 1 && Array.isArray(u.stock) && u.stock.length)) throw new Error('upsetting: partD, partH, stock[]');
  },

  /** Як виглядає одиниця продукції на складі біля майстерні (для 3D-купи) */
  product(tpl) { return { shape: 'disc', d: tpl.upsetting.partD, h: tpl.upsetting.partH }; },
  coalPrice: COAL.price,
  Manual: true // є ручний режим (src/manual/forge.js)
};
