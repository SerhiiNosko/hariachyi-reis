// Інші машини в кадрі: логіка – sim.js, моделі – vehicles.js, набори InstancedMesh, рівні деталізації й матеріали – models/fleet.js. Кількість викликів не залежить від кількості машин.
import * as THREE from 'three';
import { createTrafficSim, createReferee, SLOW_ONES, SNOW } from './sim.js';
import { createFleet } from './models/fleet.js';
import { createTrafficSound, gustOf } from './sound.js';
import { parkedCars } from './parked.js';
import { createPeople } from './people.js';
import { createBoxes } from './boxes.js';
import { readPlayer } from './player.js';

/** Кольори за c.color (0…7). Легковики: парні номери – седан, непарні – універсал, тож у кожного свої чотири. Фургони, автобуси й фури здебільшого білі */
const HEX = { white: 0xe6e8e7, silver: 0xb3b8bb, grey: 0x6f7579, black: 0x101214, blue: 0x14284a, red: 0x6e1214, beige: 0xb7a88b, green: 0x24402f, brick: 0x8a2a1e, mustard: 0xb98324, rust: 0xa8431a, sky: 0x3d6f96, cream: 0xd6cdb0, teal: 0x2b6a66, dove: 0x8fb0c0, mint: 0x9db8a0, ochre: 0xb98a3c, cherry: 0x6d2b2e, dusty: 0x4b6c8c, olive: 0x6b6f4a }, tone = names => names.split(' ').map(n => new THREE.Color(HEX[n]));
const CARS = tone('white black silver grey red beige blue white'), PAINT = { car: CARS, car2: CARS, van: tone('white white silver white grey white blue beige'), bus: tone('white silver white white red white white blue'), truck: tone('white blue white red silver white green grey'), tractor: tone('blue red green blue red blue green red'), combine: tone('brick mustard rust sky brick cream teal red'), old: tone('cream dove mint ochre cherry beige dusty olive'), police: tone('white white white white white white white white') };

export function createTraffic({ scene, world, quality, seed = Date.now() & 0xffff, audioCtx = null }) {
  const net = world.network, count = quality.traffic, rest = parkedCars(net, { share: quality.id === 'low' ? 0.22 : 0.45 }), solids = world.collidersNear;   // лише нерухоме: машини до цієї функції додає main.js пізніше
  for (const c of rest) if (c.lot) c.y = world.heightAt(c.x, c.z);
  const sim = createTrafficSim(net, { count, seed, tractors: 1, slow: Object.keys(SLOW_ONES), patrol: true, parked: 2, rest, ground: world.heightAt, solids }), judge = createReferee(net, sim), root = new THREE.Group(); root.name = 'traffic'; scene.add(root);
  const SHOW = quality.id === 'low' ? 150 : 300, LOT = 80, fleet = createFleet({ quality, count: sim.cars.length + Math.min(rest.length, LOT), root });
  const people = createPeople({ root, world, net, sim, quality });
  const near = createBoxes(sim, rest);
  const P = {}, player = { on: false }, listeners = new Set();
  let blinkT = 0, now = 0, judgeT = 0, focus = 0;
  // звук чотирьох найближчих машин і порив повітря від великої, що промчала поруч
  const sound = createTrafficSound(audioCtx), heard = sim.cars.map(() => ({ id: 0, kind: 'car', d: 0, v: 0, closing: 0, side: 0 })), order = [], gust = { k: 0, side: 1, n: 0 };   // n – скільки поривів було: новий – новий поштовх
  function listen(b, dt, inside) {
    order.length = 0; gust.k *= Math.exp(-dt * 1.9); const fx = -Math.sin(b.heading), fz = -Math.cos(b.heading);
    for (const c of sim.cars) {
      if (!c.active) continue; const dx = c.x - b.x, dz = c.z - b.z; if (dx * dx + dz * dz > 9000) continue;
      const along = dx * fx + dz * fz, across = -dx * fz + dz * fx, rx = -Math.sin(c.heading) * c.v - fx * b.speed, rz = -Math.cos(c.heading) * c.v - fz * b.speed, o = heard[c.id], r = Math.hypot(dx, dz) || 1;
      o.id = c.id; o.kind = c.kind; o.v = c.v; o.d = Math.hypot(Math.max(0, Math.abs(along) - c.k.hl), across); o.closing = -(rx * dx + rz * dz) / r; o.side = across / Math.max(5, r); order.push(o);
      const g = gustOf(c.kind, Math.max(0, Math.abs(along) - c.k.hl), Math.abs(across) - c.k.hw - 1.27, Math.hypot(rx, rz)); if (g > 0 && !c.blew) { c.blew = true; gust.k = g; gust.side = across < 0 ? 1 : -1; gust.n++; } else if (g === 0) c.blew = false;
      if (c.flash > 1.1 && c.dir !== player.dir && !c.honked) { c.honked = true; sound.horn(c.kind === 'truck' || c.kind === 'bus', o.d); } else if (c.flash <= 0) c.honked = false;
    }
    order.sort((p, q) => p.d - q.d); if (order.length > 4) order.length = 4; sound.update(dt, order, { inside, wetness: world.wetness ?? 0 });
  }
  return {
    sim, player, gust, people, parked: rest,
    /** Дописати машини до списку перешкод; n – скільки там уже є */
    near,
    on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    /** Удар гравця. Машину знаходить і відкидає сама симуляція (crash.js) за прямокутниками; виклик лишено для сумісності */
    crash() {},
    update(dt, truck, { honk = false, driving = true } = {}) {
      const b = truck.box(); player.honk = honk; player.mass = truck.state.massKg; sim.snow = (world.snow ?? 0) > 0.5; sim.grip = sim.snow ? SNOW.slide : 1 - 0.36 * (world.wetness ?? 0); focus = readPlayer(net, b, truck.trailerBox(), player) ?? net.project(b.x, b.z, P)?.s ?? focus; now += dt; blinkT = (blinkT + dt) % 0.74; sim.update(dt, focus, player);
      for (const l of sim.lights) if (l.arms) for (const id of l.arms) { const st = l.stateFor(id); if ((l.shown ??= {})[id] !== st) { l.shown[id] = st; world.setLights(id, st); } } else if (l.shown !== l.state) { l.shown = l.state; world.setLights(l.id, l.state); }
      if (driving && (judgeT += dt) >= 0.1) { judgeT = 0; for (const k of judge(player.cross ? null : player, now, player.parts?.[0])) for (const fn of listeners) fn(k); }
      people.update(dt, b.x, b.z, focus, player); listen(b, dt, truck.cameraMode === 'cabin');
      const night = world.isNight?.() || (world.fog ?? 0) > 0.3 ? 1 : 0.35, blink = blinkT < 0.4 ? 1 : 0; fleet.begin(b.x, b.z, world.wetness ?? 0);
      for (const c of sim.cars) {
        if (!c.active) continue; const kind = c.kind === 'car' && c.color & 1 ? 'car2' : c.kind;
        fleet.add(kind, c, PAINT[kind][c.color], c.flash > 0 && blink ? 2.5 : night, c.brake ? 1 : 0, (c.blink === -1 || c.blink === 2) ? blink : 0, c.blink > 0 ? blink : 0, dt);
      }
      let shown = 0; for (const c of rest) if (shown < LOT && (c.x - b.x) ** 2 + (c.z - b.z) ** 2 < SHOW * SHOW) { shown++; const kind = c.kind === 'car' && c.color & 1 ? 'car2' : c.kind; fleet.add(kind, c, PAINT[kind][c.color], 0, 0, c.blink ? blink : 0, c.blink ? blink : 0, c.body ? dt : 0); }
      fleet.end();
    },
    dispose() { scene.remove(root); fleet.dispose(); sound.dispose(); people.dispose(); listeners.clear(); }
  };
}
