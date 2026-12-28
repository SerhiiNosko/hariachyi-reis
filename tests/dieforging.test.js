import test from 'node:test'; import assert from 'node:assert/strict';
import { simulateDieForging as sim, DIE_PARTS, DIE_PRESSES } from '../src/sim/dieforging.js';
const G = DIE_PARTS.gear, run = o => sim({ material: 'st40x', part: 'gear', T0: 1170, stockMassKg: G.massKg * 1.19, flashT: G.hRec * 1.1, press: 'crank40', ...o });
const keys = r => r.defects.map(d => d.key);
test('правильний режим заповнює рівчак без браку', () => { const r = run({}); assert.ok(!r.scrap && r.fill > 0.995 && r.quality >= 90, JSON.stringify([r.fill, r.quality, keys(r)])); });
test('мало металу – незаповнення; забагато – зайвий облой', () => { assert.ok(keys(run({ stockMassKg: G.massKg * 1.02 })).includes('df.underfill')); assert.ok(keys(run({ stockMassKg: G.massKg * 1.4 })).includes('df.flash')); });
test('тонший місток і холодніший метал – більше зусилля', () => { assert.ok(run({ flashT: G.hRec }).Fpeak > run({ flashT: G.hRec * 1.6 }).Fpeak); assert.ok(run({ T0: 1050 }).Fpeak > run({ T0: 1180 }).Fpeak); });
test('надто холодна заготовка зупиняє прес', () => assert.ok(run({ T0: 900, press: 'crank25' }).stalled));
test('маса зберігається: поковка + облой + окалина = заготовка', () => { const r = run({}), m = G.massKg * 1.19; assert.ok(Math.abs(G.massKg * r.fill + r.flashKg + r.burnOffKg - m) < 0.02 * m); });
test('зусилля зростає до кінця ходу, числа скінченні', () => { const r = run({}); assert.ok(r.curve.every(c => Number.isFinite(c.F + c.T + c.fill))); assert.ok(r.curve.at(-1).F > 5 * r.curve[5].F); });
test('пояснення – три рядки', () => { for (const r of [run({ T0: 900 }), run({ T0: 1400 }), run({ stockMassKg: 2 })]) for (const d of r.defects) for (const l of ['uk', 'en', 'de']) assert.equal(d.text[l].split('\n').length, 3, d.key); });
test('швидкість сервопреса й час перекладання: без них результат той самий, повільніше – холодніше', () => {
  const end = r => r.curve.at(-1).T, press = 'crank40', v = DIE_PRESSES[press].v;
  assert.deepEqual(run({ press }), run({ press, v, transfer: 5 })); assert.ok(run({ press, transfer: 2 }).curve[0].T > run({ press }).curve[0].T); assert.ok(end(run({ press, v: v / 4 })) < end(run({ press })));
});
