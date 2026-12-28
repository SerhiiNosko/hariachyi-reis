// Пресування: фізичні факти моделі та розв'язність кожного замовлення плагіна перебором параметрів.
import test from 'node:test';
import assert from 'node:assert';
import { simulateExtrusion, unitCostPerKg, CONTAINERS } from '../../src/ported/sim/extrusion.js';
import { MATERIALS } from '../../src/ported/sim/materials.js';
import plugin from '../../src/ported/processes/extrusion.js';

const ex = (o) => simulateExtrusion({ material: 'al', shape: 'rod', d: 25, method: 'direct', Dc: 100, L0: 300, butt: 12, T0: 480, v: 6, lube: 'dry', ...o });

test('pressure grows linearly with ln R (Johnson)', () => {
  const rs = [40, 30, 20, 14].map(d => ex({ d, method: 'indirect' }));
  for (let i = 1; i < rs.length; i++) assert.ok(rs[i].pPeak > rs[i - 1].pPeak && rs[i].lnR > rs[i - 1].lnR);
  for (const r of rs) assert.ok(Math.abs(r.pd / r.kf - (0.8 + 1.5 * r.lnR)) < 1e-9);
});

test('direct needs more force than indirect; the difference grows with billet length', () => {
  // зусилля прориву (на початку ходу) — без кінцевого підйому
  const Fbt = o => { const r = ex({ butt: 20, ...o }); return r.curve.find(c => c.s >= r.sBt).F; };
  const d1 = Fbt({ L0: 160 }), d2 = Fbt({ L0: 440 }), i1 = Fbt({ L0: 160, method: 'indirect' }), i2 = Fbt({ L0: 440, method: 'indirect' });
  assert.ok(d1 > i1 && d2 > i2);
  assert.ok(d2 - i2 > 1.5 * (d1 - i1), `${d1} ${d2} ${i1} ${i2}`);
  assert.ok(Math.abs(i2 - i1) / i1 < 0.1, 'indirect ~ independent of length');
});

test('direct: peak at breakthrough, then the force falls; indirect: flat', () => {
  const steady = r => r.curve.filter(c => c.s >= r.sBt && c.L > 0.3 * r.Dc);
  const d = steady(ex({})), i = steady(ex({ method: 'indirect' }));
  assert.ok(d[0].F > 1.4 * d[d.length - 1].F, 'direct falls');
  assert.ok(i[0].F / i[i.length - 1].F < 1.1, 'indirect flat');
});

test('hotter billet → lower force; too cold → stall', () => {
  assert.ok(ex({ T0: 500 }).Fpeak < ex({ T0: 440 }).Fpeak);
  assert.ok(ex({ T0: 250, Dc: 125, L0: 400 }).stallAt);
  assert.ok(simulateExtrusion({ material: 'st45', shape: 'rod', d: 22, method: 'direct', Dc: 80, L0: 240, butt: 15, T0: 900, v: 60, lube: 'glass' }).scrap);
});

test('Al: exit temperature rises with ram speed → speed (fir-tree) cracking', () => {
  const tube = o => ex({ shape: 'tube', d: 30, wall: 2, ...o });
  assert.ok(tube({ v: 20 }).TexMax > tube({ v: 4 }).TexMax);
  assert.ok(!tube({ T0: 490, v: 4 }).crackAt);
  const hot = tube({ T0: 520, v: 30 });
  assert.ok(hot.defects.some(d => d.key === 'exSpeedCrack'), JSON.stringify(hot.defects));
  assert.ok(hot.TexMax > MATERIALS.al.forge.Tmelt - 40);
  // у прямому пресуванні T на виході росте під кінець ходу (тепло тертя), у зворотному — ні
  const dir = ex({ v: 10 }), ind = ex({ v: 10, method: 'indirect' });
  assert.ok(dir.TexMax - dir.TexMin > 2 * (ind.TexMax - ind.TexMin));
});

test('short butt → extrusion defect (pipe); steel without glass → galling; indirect stem bore', () => {
  // L1 ≈ 276 мм: 6% ≈ 17 мм — мало для прямого (≥ 0,3·D = 30 мм), досить для зворотного (≥ 0,1·D = 10 мм)
  assert.ok(ex({ butt: 6 }).defects.some(d => d.key === 'exPipe'));
  assert.ok(!ex({ butt: 6, method: 'indirect' }).defects.some(d => d.key === 'exPipe'));
  assert.ok(!ex({ butt: 12 }).defects.some(d => d.key === 'exPipe'));
  const st = { material: 'st45', shape: 'rod', d: 22, Dc: 80, L0: 240, butt: 15, T0: 1200, v: 60 };
  assert.ok(ex({ ...st, lube: 'dry' }).defects.some(d => d.key === 'exGalling'));
  assert.ok(!ex({ ...st, lube: 'glass' }).scrap, JSON.stringify(ex({ ...st, lube: 'glass' }).defects));
  assert.ok(ex({ d: 55, Dc: 80, method: 'indirect' }).defects.some(d => d.key === 'exStemBore'));
});

test('copper is extruded dry (shell); 6063 billet below 450 °C is penalised; container friction ~50 % at L = 3.5·D', () => {
  const cu = { material: 'cu', shape: 'bar', w: 40, t: 5, method: 'direct', Dc: 80, L0: 280, butt: 10, T0: 800, v: 25 };
  assert.ok(ex({ ...cu, lube: 'graphite' }).defects.some(d => d.key === 'exLubeCu'));
  assert.ok(!ex({ ...cu, lube: 'dry' }).defects.some(d => d.key === 'exLubeCu'));
  assert.ok(ex({ T0: 430 }).defects.some(d => d.key === 'exColdBillet'));
  assert.ok(!ex({ T0: 460 }).defects.some(d => d.key === 'exColdBillet'));
  // Bauser, рис. 3.5: на початку прямого пресування Al ≈ 50 % зусилля йде на тертя об контейнер
  const Fbt = o => { const r = ex({ d: 16, L0: 350, ...o }); return r.curve.find(c => c.s >= r.sBt).F; };
  const share = 1 - Fbt({ method: 'indirect' }) / Fbt({});
  assert.ok(share > 0.35 && share < 0.6, 'friction share ' + share.toFixed(2));
});

// ---------- розв'язність замовлень ----------
function search(o, { methods, lubes }) {
  const e = o.extrusion, f = MATERIALS[o.material].forge;
  let best = null;
  for (const method of methods) for (const lube of lubes) for (const Dc of CONTAINERS) for (const kL of [1.5, 2.5, 3.5, 4.5])
    for (const butt of [5, 8, 10, 12, 15, 20]) for (let T0 = f.Tmin - 60; T0 < f.Tmelt; T0 += 20)
      for (const v of [1, 2, 3, 4, 6, 8, 10, 12, 16, 20, 25, 30, 40, 60, 80, 120]) {
        const p = { material: o.material, shape: 'rod', ...e, method, lube, Dc, L0: Math.round(kL * Dc / 10) * 10, butt, T0, v };
        const r = simulateExtrusion(p);
        if (r.scrap || r.quality < 80) continue;
        const cost = unitCostPerKg(r) + r.coalPerKg * 8;
        const s = { method, lube, Dc, L0: p.L0, butt, T0, v, q: r.quality, F: +(r.Fpeak / 1e6).toFixed(2), profit: +(o.price * (0.6 + 0.4 * r.quality / 100) - cost).toFixed(1) };
        if (!best || s.profit > best.profit) best = s;
      }
  return best;
}
const BASE = { methods: ['direct'], lubes: ['dry', 'graphite'] };
const ALL = { methods: ['direct', 'indirect'], lubes: ['dry', 'graphite', 'glass'] };

for (const o of plugin.content.orders) {
  test('feasible: ' + o.id, () => {
    plugin.validate(o);
    const extra = o.requires && o.requires !== 'extrusion';
    const best = search(o, extra ? ALL : BASE);
    console.log(o.id, JSON.stringify(best));
    assert.ok(best, 'no feasible setup');
    assert.ok(best.profit > 0, 'not profitable: ' + best.profit);
    if (extra) assert.equal(search(o, BASE), null, 'should need research ' + o.requires);
  });
}

test('plugin texts: every defect key has uk/en/de text', () => {
  const keys = new Set();
  for (const o of plugin.content.orders) for (const T0 of [20, 300, 480, 560, 900, 1200, 1400]) for (const method of ['direct', 'indirect']) for (const lube of ['dry', 'graphite', 'glass'])
    for (const v of [1, 10, 100]) for (const butt of [3, 15]) simulateExtrusion({ material: o.material, shape: 'rod', ...o.extrusion, method, lube, Dc: 80, L0: 200, butt, T0, v }).defects.forEach(d => keys.add(d.key));
  for (const k of keys) for (const l of ['uk', 'en', 'de']) assert.ok(plugin.texts[l]['def.' + k], l + ' def.' + k);
  for (const l of ['uk', 'en', 'de']) assert.ok(plugin.texts[l]['bld.extrude'] && plugin.texts[l]['bdesc.extrude']);
  for (const a of plugin.content.articles) assert.ok(a.quiz.options.length === 3 && a.quiz.options[a.quiz.answer].de);
});
