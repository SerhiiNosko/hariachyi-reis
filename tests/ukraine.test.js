// Кордони на великій карті: Крим, Севастополь, Донецьк і Луганськ – Україна. Без цього карту в гру не ставити.
import test from 'node:test'; import assert from 'node:assert/strict';
import { OUTLINE, RIVERS, CITIES, place } from '../src/core/ukraine.js'; import { NAMES, SITE_CITY, MORE, mapSvg, pt } from '../src/core/bigmap.js';
const rings = OUTLINE.split('Z').filter(Boolean).map(s => s.slice(1).split('L').map(p => p.split(' ').map(Number)));
const inside = ([x, y]) => { let c = false; for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [x1, y1] = r[j], [x2, y2] = r[i]; if ((y1 > y) !== (y2 > y) && x < (x2 - x1) * (y - y1) / (y2 - y1) + x1) c = !c; } return c; };
test('усі міста карти – в Україні, зокрема Сімферополь, Севастополь, Донецьк і Луганськ', () => {
  for (const id of ['simferopol', 'sevastopol', 'donetsk', 'luhansk']) assert.ok(CITIES[id], id);
  for (const [id, [lon, lat]] of Object.entries(CITIES)) assert.ok(inside(place(lon, lat)), id);
  for (const [n, lon, lat] of [['Керч', 36.45, 45.34], ['Ялта', 34.15, 44.52], ['Маріуполь', 37.54, 47.12], ['Ужгород', 22.32, 48.62], ['Суми', 34.80, 50.91]]) assert.ok(inside(place(lon, lat)), n);
});
test('сусіди – не в Україні', () => { for (const [n, lon, lat] of [['Ростов', 39.70, 47.23], ['Курськ', 36.19, 51.73], ['Бєлгород', 36.59, 50.60], ['Кишинів', 28.86, 47.01], ['Гомель', 30.98, 52.43], ['Жешув', 22.00, 50.04]]) assert.ok(!inside(place(lon, lat)), n); });
test('карта: міста гри підписані трьома мовами, річки є, вантажівка на відрізку', () => {
  for (const id of Object.values(SITE_CITY)) assert.ok(pt(id).every(Number.isFinite), id); for (const [id, [lon, lat]] of Object.entries(MORE)) assert.ok(inside(place(lon, lat)), id); for (const n of Object.values(NAMES)) for (const l of ['uk', 'en', 'de']) assert.ok(n[l]);
  assert.ok(RIVERS['Дніпро'] && RIVERS['Дністер']); const s = mapSvg(o => o.uk, { at: { from: 'dnipro_metal', to: 'kharkiv_forge', k: 0.5 }, goal: 'kharkiv_forge' }); assert.ok(s.includes('Севастополь') && s.includes('class="me"') && s.includes('class="aim"') && / class="ob open aim"/.test(s));
  const [a, b] = [pt('kharkiv'), pt('dnipro')]; assert.ok(a[1] < b[1] && a[0] > b[0], 'Харків північніше й східніше за Дніпро');
});
