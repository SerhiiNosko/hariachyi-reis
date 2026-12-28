// Пробна гірська ділянка (dev/world.serpentine.js): межі підйому й радіуса, на яких перевіряють вантажівку, автопілот і потік.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs';
import '../dev/world.serpentine.js';
import { createLayout } from '../src/world/layout.js';
const { roads: R, terrain: T } = createLayout('serpentine'), { ring } = R, site = id => R.sites.find(s => s.id === id);

test('серпантин: підйом до 8 %, радіус від 35 м, перепад понад 100 м', () => {
  let g = 0, k = 0; for (let i = 0; i < ring.n; i++) { g = Math.max(g, Math.abs(ring.y[(i + 1) % ring.n] - ring.y[i]) / ring.ds); k = Math.max(k, Math.abs(ring.k[i])); }
  assert.ok(g > 0.07 && g <= 0.08, `ухил ${(g * 100).toFixed(1)} %`); assert.ok(1 / k >= 35 && 1 / k < 40, `радіус ${(1 / k).toFixed(1)} м`);
  assert.ok(site('trial_high').y - site('trial_low').y > 100);
});
test('серпантин: висота є в кожному вузлі рельєфу', () => {
  for (let x = -3800; x <= 3800; x += 8) for (let z = -3800; z <= 3800; z += 8) assert.ok(Number.isFinite(T.gridHeight(x, z)), `немає висоти: ${x}, ${z}`);
});
test('серпантин: полотно не занурене в схил, а схил між витками без стрибків', () => {
  const p = {}, q = {};
  for (let s = 0; s < R.L; s += 7) for (const lat of [-6, -3, 0, 3, 6]) { R.at(s, lat, p); assert.ok(T.gridHeight(p.x, p.z) < R.ribbonHeight(p.x, p.z) + 0.02, `земля над дорогою: s ${s}, ${lat} м`); }
  for (let s = site('trial_low').s + 1000; s < site('trial_high').s - 700; s += 9) for (let lat = -36; lat < 36; lat += 3) { R.at(s, lat, p); R.at(s, lat + 3, q); const d = Math.abs(T.heightAt(p.x, p.z) - T.heightAt(q.x, q.z)); assert.ok(d < 5, `стрибок ${d.toFixed(1)} м: s ${s.toFixed(0)}, ${lat} м`); }
});
test('серпантин: рейс угору й униз іде тією самою дорогою, на крутих поворотах 40 км/год', () => {
  const up = R.route(site('trial_low').spawn, 'trial_high'), down = R.route(site('trial_high').spawn, 'trial_low');
  assert.ok(Math.abs(up.length - down.length) < 60 && up.length > 3500 && up.length < 5500);
  for (let i = 0; i < ring.n; i++) if (Math.abs(ring.k[i]) > 1 / 90) assert.equal(R.limitAt(i * ring.ds), 40);
});
test('пробний регіон не потрапляє в гру: src про нього не знає', () => {
  const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(d + '/' + e.name) : [d + '/' + e.name]);
  for (const f of walk('src').filter(f => f.endsWith('.js'))) assert.ok(!/serpentine|trial_(low|high)/.test(readFileSync(f, 'utf8')), f);
});
