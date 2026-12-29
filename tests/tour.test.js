// Вільна їзда: дорога не закінчується, у двори не завертає, назад не веде
import test from 'node:test'; import assert from 'node:assert/strict';
import { createRoads } from '../src/world/roads.js'; import { hills } from '../src/world/terrain.js';
import { nextStop, tourOrder, TURN } from '../src/core/tour.js'; import { routeFrom, exitPose, targetSite } from '../src/core/trip.js';
const roads = createRoads(hills), world = { sites: roads.sites, network: roads.network, route: roads.route }, net = roads.network, P = {};
const pose = (s, dir) => { net.at(s, P); const h = P.heading, lat = 1.9 * dir; return { x: P.x + Math.cos(h) * lat, z: P.z - Math.sin(h) * lat, heading: dir > 0 ? h : h + Math.PI }; };

for (const dir of [1, -1]) test(`коло навколо країни, напрям ${dir}: ціль завжди попереду`, () => {
  let to = null, turns = 0;
  for (let m = 0; m < net.length * 1.2; m += 60) {
    const at = ((dir * m) % net.length + net.length) % net.length; if (roads.hubAt(at)?.round) continue;   // вісь траси йде крізь острівець кола
    const s = pose(at, dir), next = nextStop(world, s, to); if (next !== to) turns++; to = next;
    const r = routeFrom(world, s, to), p = r.points; assert.ok(r.length > TURN * 0.8, `s ${m}: до цілі лише ${Math.round(r.length)} м`);
    const i = Math.min(p.length - 2, 16), dx = p[i] - s.x, dz = p[i + 1] - s.z, ahead = -(dx * Math.sin(s.heading) + dz * Math.cos(s.heading)); assert.ok(ahead > 0, `s ${m}: маршрут веде назад`);
  }
  assert.ok(turns >= 3 && turns < 14, `ціль змінилася ${turns} разів`);
});
test('з кожного двору є куди виїхати, і ціль у дворі не стрибає', () => {
  for (const q of world.sites) { const s = exitPose(world, q.id, world.sites.find(w => w.id !== q.id).id), to = nextStop(world, s); assert.notEqual(to, q.id); assert.equal(nextStop(world, { x: q.dock.x, z: q.dock.z, heading: q.dock.heading }, to), to); }
});
test('розвернувся на дорозі – ціль теж міняє бік, а посеред розвороту стоїть на місці', () => {
  const a = pose(3000, 1), to = nextStop(world, a), b = pose(3000, -1); assert.equal(nextStop(world, { ...a, heading: a.heading + Math.PI / 2 }, to), to); assert.notEqual(nextStop(world, b, to), to);
});
test('замовлення вільної їзди: ціль є, вантажу й плати немає', () => { const o = tourOrder('x'); assert.equal(targetSite({ stage: 'free' }, o), 'x'); assert.equal(o.pay, undefined); for (const l of ['uk', 'en', 'de']) assert.ok(o.title[l]); });
