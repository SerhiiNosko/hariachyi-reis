// «Повернути на дорогу» на справжніх дорогах: носом за маршрутом, на смузі й ближче до цілі
import test from 'node:test'; import assert from 'node:assert/strict';
import { createRoads } from '../src/world/roads.js'; import { hills } from '../src/world/terrain.js';
import { backOnRoad } from '../src/core/handsfree.js'; import { remaining } from '../src/core/trip.js';
const roads = createRoads(hills);
test('усі маршрути: повернення ставить на маршрут носом до цілі', () => {
  let n = 0, worst = 0;
  for (const a of roads.sites) for (const b of roads.sites) { if (a === b) continue; const pts = roads.route({ x: a.dock.x, z: a.dock.z }, b.id).points;
    for (let i = 20; i + 60 < pts.length; i += 90) for (const [off, turn] of [[0, 0], [9, 1.2], [-14, Math.PI], [6, -2.4]]) {
      const h = Math.atan2(pts[i] - pts[i + 2], pts[i + 1] - pts[i + 3]), s = { x: pts[i] + Math.cos(h) * off, z: pts[i + 1] - Math.sin(h) * off, heading: h + turn };
      const p = backOnRoad(pts, s, null); assert.ok(p); const at = remaining(pts, p.x, p.z), on = remaining(pts, p.x - Math.sin(p.heading) * 6, p.z - Math.cos(p.heading) * 6); n++;
      assert.ok(at.off < 0.5, `${a.id} → ${b.id}: не на маршруті`); assert.ok(on.left < at.left - 4, `${a.id} → ${b.id}: носом не до цілі`); worst = Math.max(worst, on.off);
    } }
  assert.ok(n > 1000, String(n)); assert.ok(worst < 4, `збочення через 6 м ${worst}`);
});
