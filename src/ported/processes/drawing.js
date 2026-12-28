// Плагін процесу «Волочіння дроту».
import { t, L } from '../i18n.js';
import { MATERIALS, LUBRICANTS } from '../sim/materials.js';
import { simulateDrawing } from '../sim/drawing.js';
import { DrawView } from '../card/drawView.js';
import { drawPasses } from '../card/chart.js';

export default {
  id: 'drawing',
  building: 'wire',
  unit: 'kg',
  cycle: 0.7,
  name: { uk: 'Волочіння дроту', en: 'Wire drawing', de: 'Drahtziehen' },

  defaults(tpl) {
    const d = tpl.drawing;
    return { material: tpl.material, dIn: d.dIn, dOut: d.dOut, minUts: d.minUts, minElong: d.minElong,
      passes: 4, alphaDeg: 12, lube: 'dry', annealEvery: 0, finalAnneal: false, speed: 2 };
  },

  controls(p, tpl, game) {
    const r = 1 - ((p.dOut / p.dIn) ** 2) ** (1 / p.passes);
    const an = !game.has('anneal');
    return [
      { type: 'spec', lines: [
        `⌀${p.dIn} → ⌀${p.dOut} mm · ε = <b>${(2 * Math.log(p.dIn / p.dOut)).toFixed(2)}</b>`,
        p.minUts ? `<span class="hl">σв ≥ ${p.minUts} MPa</span>` : '', p.minElong ? `<span class="hl">δ ≥ ${p.minElong}%</span>` : '',
        `${t('rPass')}: <b>${(r * 100).toFixed(1)}%</b>`] },
      { type: 'range', name: 'passes', label: t('passes'), min: 1, max: 16, step: 1, rerender: true },
      { type: 'range', name: 'alphaDeg', label: t('angle'), min: 2, max: 24, step: 1, unit: '°' },
      { type: 'seg', name: 'lube', label: t('lube'), options: Object.entries(LUBRICANTS).filter(([k]) => k !== 'graphite').map(([k, l]) => [k, L(l.name), l.research && !game.has(l.research)]) },
      { type: 'seg', name: 'annealEvery', label: t('annealEvery'), options: [[0, t('never')], [2, '2', an], [3, '3', an], [4, '4', an], [5, '5', an], [6, '6', an]] },
      { type: 'seg', name: 'finalAnneal', label: t('finalAnneal'), options: [[false, '—'], [true, '✓', an]] },
      { type: 'range', name: 'speed', label: t('drawSpeed'), min: 0.5, max: 8, step: 0.5 }
    ];
  },

  simulate: (p) => simulateDrawing(p),
  View: DrawView,
  chart(cv, res, upto) { drawPasses(cv, res, upto, { x: t('passN'), limit: t('breakLine'), empty: t('noTrial') }); },

  economics(res, p) {
    const mat = MATERIALS[p.material];
    return { unitCost: mat.pricePerKg * 1.04 + res.energyPerKg + res.dieWear + 1.5, coalPerUnit: res.annealCoalPerKg, scrapRate: 0.02 + res.scrapRate, trialCost: mat.pricePerKg };
  },

  kv(res) {
    return [[t('rPass'), (res.rPass * 100).toFixed(1) + '%'], [t('sdRatio') + ' (max)', res.maxRatio.toFixed(2)], [t('uts'), Math.round(res.uts) + ' MPa'], [t('elong'), res.elong.toFixed(1) + '%'],
      ['μ · α_opt', `${res.mu} · ${(Math.sqrt(1.5 * res.mu * res.epsPass) * 180 / Math.PI).toFixed(1)}°`]];
  },

  orderSpec(tpl) {
    const d = tpl.drawing;
    return [`⌀${d.dIn} → ⌀${d.dOut} mm`, d.minUts ? `σв ≥ ${d.minUts} MPa` : '', d.minElong ? `δ ≥ ${d.minElong}%` : ''].filter(Boolean);
  },

  validate(o) {
    const d = o.drawing || {};
    if (!(d.dIn > d.dOut && d.dOut > 0.1)) throw new Error('drawing: dIn > dOut');
  },

  product(tpl) { return { shape: 'coil', d: tpl.drawing.dOut }; }
};
