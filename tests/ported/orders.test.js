// Кожне замовлення базового модуля має хоча б одне досяжне рішення без браку.
import test from 'node:test';
import assert from 'node:assert';
import { BASE_MODULE } from '../../src/ported/content/base.js';
import { simulateUpsetting } from '../../src/ported/sim/upsetting.js';
import { simulateDrawing } from '../../src/ported/sim/drawing.js';

for (const o of BASE_MODULE.orders) {
  test('feasible: ' + o.id, () => {
    let best = null;
    if (o.process === 'upsetting') {
      const u = o.upsetting;
      for (const d0 of u.stock) for (let T0 = 20; T0 <= 1300; T0 += 10) for (const lube of ['dry', 'oil', 'graphite']) for (const press of ['screw', 'hydro']) {
        const r = simulateUpsetting({ material: o.material, d0, partD: u.partD, partH: u.partH, T0, lube, press, v: press === 'screw' ? 550 : 30, maxTemp: u.maxTemp });
        if (!r.scrap && r.quality >= 80) {
          const cost = r.metalCost + r.energyCost + 3 + r.coalKg * 8;
          const s = { d0, T0, lube, press, q: r.quality, F: (r.Fpeak / 1e6).toFixed(2), profit: +(o.price * (0.6 + 0.4 * r.quality / 100) - cost).toFixed(1) };
          if (!best || s.profit > best.profit) best = s;
        }
      }
    } else {
      const d = o.drawing;
      for (let passes = 1; passes <= 16; passes++) for (let a = 2; a <= 24; a++) for (const lube of ['dry', 'oil', 'soap']) for (const annealEvery of [0, 2, 3, 4, 5, 6]) for (const finalAnneal of [false, true]) {
        const r = simulateDrawing({ material: o.material, dIn: d.dIn, dOut: d.dOut, passes, alphaDeg: a, lube, annealEvery, finalAnneal, speed: 2, minUts: d.minUts, minElong: d.minElong });
        if (!r.scrap && r.quality >= 80) {
          const cost = 0; void cost;
          const s = { passes, a, lube, annealEvery, finalAnneal, q: r.quality };
          if (!best || passes < best.passes) best = s;
        }
      }
    }
    console.log(o.id, JSON.stringify(best));
    assert.ok(best, 'no feasible setup');
  });
}
