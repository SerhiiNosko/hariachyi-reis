// Ніхто не проїжджає крізь когось: поїздки з потоком на справжніх дорогах і автопоїзд у незручних позах. Повний прогін на 42 маршрутах – node dev/audit/overlap.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import { drive, net, parked, roads } from '../dev/audit/ride.mjs'; import { pose, stand } from '../dev/audit/poses.mjs'; import { readPlayer } from '../src/traffic/player.js';

for (const [from, to, seed] of [['kharkiv_forge', 'poltava_profile', 2], ['khpi_kmit', 'poltava_profile', 2], ['poltava_agro', 'dnipro_rolling', 1], ['dnipro_metal', 'kharkiv_wire', 1], ['khpi_kmit', 'kharkiv_forge', 4]]) test(`поїздка ${from} → ${to}: перетинів немає`, () => {
  const r = drive(from, to, seed); assert.ok(r.done, 'доїхав'); assert.deepEqual(r.hits, [], 'з автопоїздом'); assert.deepEqual(r.pairs, [], 'між машинами'); assert.deepEqual(r.rest, [], 'із припаркованими'); assert.deepEqual(r.fines, []);
});
const gate = roads.sites[1].s;
for (const [name, s, lat, a, at] of [['упоперек дороги', 2600, 0, Math.PI / 2, Math.PI / 2], ['розворот', 2600, 2, 1.2, 0.3], ['складений', gate, -2, 2.2, 0.7], ['хвіст на узбіччі', 2600, 5.4, -0.5, -0.25]]) test(`автопоїзд стоїть: ${name} – машини його не проходять наскрізь`, () => { const [b, tb] = pose(s, lat, a, at), r = stand(b, tb, { sec: 60 }); assert.equal(r.worst, 0, r.who); });
test('тягач уже у дворі, а причіп ще перекриває дорогу: гравець для потоку лишається на дорозі', () => {
  const f = roads.sites[1], b = { ...f.world(0, 17), heading: f.heading, hw: 1.25, hl: 3, speed: 0 }, tb = { ...f.world(0, 6), heading: f.heading, hw: 1.27, hl: 6.8, speed: 0 }, pl = {}; assert.notEqual(readPlayer(net, b, tb, pl), null); assert.equal(pl.on, true); assert.equal(pl.parts.length, 2);
});
test('перед зупинкою, де автобус з\'їжджає на узбіччя, ніхто не припаркований', () => { for (const z of net.stops) for (const c of parked) { const L = net.length, d = ((((z.s - c.s) * c.dir) % L) + L * 1.5) % L - L / 2; if (c.dir === z.side) assert.ok(d < 0 || d >= 78, `машина за ${d.toFixed(0)} м до зупинки`); } });
