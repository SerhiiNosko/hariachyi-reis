// Тварини гри: череда, що зрідка переходить дорогу (herd.js), і ті, що живуть обабіч (scenes.js). Тут – лише вигляд; логіка в тих двох модулях.
import * as THREE from 'three';
import { createPassers, dress } from '../people/passers.js';
import { gait, reach } from '../traffic/people.js';
import { createHerd, crossings, crossingOk } from './herd.js';
import { createScenes, pose } from './scenes.js';
import { createFlock, beast, seenAt, RIG } from './models.js';

const MAX = { cow: 18, goat: 6, horse: 4, roe: 4, dog: 3, cat: 3, stork: 6, goose: 10 }, LOOKS = Array.from({ length: 400 }, (_, i) => 0.62 + i / 1100).filter(v => dress(v, false).kind === 0);   // look > 0,6 – у спокої піднімає праву руку: у ній палиця

export function createFauna({ scene, world, quality, seed = (Date.now() & 0xffff) || 1, soon = null }) {
  const net = world.network, L = net.length, root = new THREE.Group(), low = quality.id === 'low'; root.name = 'fauna'; (world.root ?? scene).add(root);
  const wrap = d => { d = ((d % L) + L) % L; return d > L / 2 ? d - L : d; }, A = {}, near = [];
  /** Стовбури й кущі біля переїзду: q – уздовж дороги, lat – від осі */
  function trunks(s) {
    net.at(s, A); const x0 = A.x, z0 = A.z, c = Math.cos(A.heading), n = Math.sin(A.heading), out = [], put = (x, z, r) => { const dx = x - x0, dz = z - z0, lat = dx * c - dz * n, q = -dx * n - dz * c; if (Math.abs(lat) < 42 && Math.abs(q) < 32) out.push({ q, lat, r }); };
    for (const dx of [-24, 0, 24]) for (const dz of [-24, 0, 24]) for (let i = 0, n = world.collidersNear(x0 + dx, z0 + dz, 20, near); i < n; i++) put(near[i].x, near[i].z, near[i].kind === 'tree' ? 0.35 : Math.min(3, near[i].r ?? 1)); for (const t of world.knock?.items ?? []) if (Math.abs(t.x - x0) < 45 && Math.abs(t.z - z0) < 45) put(t.x, t.z, Math.max(t.r ?? 0, t.half ?? 0, 0.1) + 0.1); return out;
  }
  // переїзд – там, де дерев найменше, але не далі 25 м від місця з карти: знаки від цього не зрушують
  const places = crossings(net).map(p => { let best = p.s, low = Infinity; for (let d = 0; d <= 25; d += 5) for (const e of d ? [1, -1] : [1]) { const s = ((p.s + e * d) % L + L) % L; if (!crossingOk(net, s)) continue; const n = trunks(s).filter(t => Math.abs(t.q) < 6 && Math.abs(t.lat) < 24).length + d * 0.05; if (n < low) { low = n; best = s; } } return { ...p, s: best }; });
  const herd = createHerd({ network: net, seed, places, soon, trunks }), life = createScenes(world, { seed, share: low ? 0.5 : 1, avoid: places.map(p => p.s), seen: k => seenAt(k, quality.id) }), flock = createFlock({ root, quality, max: MAX }), men = createPassers({ root, quality, max: 1 });
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.017, 1.55, 5).translate(0, -0.42, 0), new THREE.MeshStandardMaterial({ color: 0x5b4028, roughness: 0.9 })); stick.castShadow = quality.shadows; stick.matrixAutoUpdate = false; stick.visible = false; root.add(stick);
  const M = new THREE.Matrix4(), S = new THREE.Matrix4(), looks = new Map(); let steps = 0, look = LOOKS[0], who = null;

  const ground = (o, x, z, h, r) => { o.y = world.heightAt(x, z); const f = world.heightAt(x - Math.sin(h) * r, z - Math.cos(h) * r); o.pitch1 = Math.max(-0.4, Math.min(0.4, Math.atan2(f - o.y, r))); };
  /** Вигляд корови з череди: пам'ятає фазу кроку й плавність шиї */
  function cow(c, dt) {
    let o = looks.get(c); if (!o) { o = Object.assign(beast('cow', c.coat, c.seed), { size: c.size, neck1: 0, head1: 0, yaw1: 0, wag: 1.5, clock: c.seed * 50, mode: 'stand', clap: 0, next: 0, v: 0 }); ground(o, c.x, c.z, c.h, 0.9); o.pitch = o.pitch1; looks.set(c, o); }
    const v = Math.hypot(c.v, c.vq), rest = v < 0.12; if (o.x !== c.x || o.z !== c.z) ground(o, c.x, c.z, c.h, 0.9); o.x = c.x; o.z = c.z; o.h = c.h; o.clock += dt; o.v = v; o.phase = (o.phase + dt * v * Math.sign(c.v || 1) / (RIG.cow.stride * o.size * (v > 2 ? 1.75 : 1)) + 1) % 1;
    if ((o.next -= dt) < 0) { o.next = 2 + ((c.seed * 97 + o.clock) % 1) * 5; const out = Math.abs(c.u) > 7.5; o.mode = out && rest && (o.clock * 7 + c.seed * 31) % 1 < 0.75 ? 'graze' : 'stand'; [o.neck1, o.head1] = o.mode === 'graze' ? RIG.cow.graze : [-0.1 - c.seed * 0.25, 0.05]; o.yaw1 = (((o.clock * 3 + c.seed * 17) % 1) - 0.5) * 0.7; }
    if (c.on && o.mode === 'graze') { o.mode = 'stand'; o.neck1 = -0.15; o.head1 = 0.05; } if (c.look) { o.yaw1 = Math.max(-1.1, Math.min(1.1, side(c))); o.neck1 = 0.05; o.head1 = 0; }
    pose(o, dt); if (o.amp > 1.05) { o.neck1 = 0.05; o.nod = 0.07 * Math.sin(o.phase * Math.PI * 2); } const n = o.neck; o.neck += o.nod; flock.add(o); o.neck = n;
  }
  let eyeX = 0, eyeZ = 0; const side = c => { const d = Math.atan2(-(eyeX - c.x), -(eyeZ - c.z)) - c.h; return Math.atan2(Math.sin(d), Math.cos(d)); };
  function man(c, dt) {
    if (who !== c) { who = c; look = LOOKS[Math.floor(c.seed * LOOKS.length)]; steps = 0; } const v = Math.hypot(c.v, c.vq), tall = 1.0, k = Math.min(1, v / 1.25); steps += v * dt * 4.35 / tall; const L1 = gait(steps, k), L2 = gait(steps + Math.PI, k), up = Math.max(reach(L1), reach(L2)), y = world.heightAt(c.x, c.z) - (0.9 - up) * tall;
    M.makeRotationY(c.h).setPosition(c.x, y, c.z); men.add(M, 1, look, L1, L2, k);
    // палиця в правій руці: та сама поза руки, що в passers.js
    const still = k < 0.05, a = still ? 0.3 : 0.02 - L2[0] * 0.75, b = a + (still ? 1.75 : 0.16 + 0.5 * k * Math.max(0, a + 0.1)), hy = 1.4 - 0.29 * Math.cos(a) - 0.35 * Math.cos(b), hz = -0.29 * Math.sin(a) - 0.35 * Math.sin(b); S.makeRotationX(still ? 0.04 : -0.32 - a * 0.6).setPosition(0.245, hy, hz); stick.matrix.multiplyMatrices(M, S); if (hy < 1) stick.matrix.multiply(DOWN); stick.visible = true;
  }
  const DOWN = new THREE.Matrix4().makeTranslation(0, 0.2, 0), show = a => { const n = a.neck, y = a.y; if (!a.set) { const [A1, B1, C1, spots] = tone(a); a.A = A1; a.B = B1; a.C = C1; a.spots = spots; a.set = true; } a.neck += a.nod ?? 0; a.y += a.lift; flock.add(a); a.neck = n; a.y = y; }, tone = a => { const b = beast(a.kind, a.coat); return [b.A, b.B, b.C, b.spots]; };

  const me = { x: 0, z: 0, speed: 0, parts: null, snow: 0, hours: 12 };
  return {
    herd, scenes: life.scenes, places, root, flock,
    /** Для руху машин і автопілота: { on, s, half, stop }. Стати за stop метрів до s ∓ half. Той самий об'єкт завжди */
    gate: herd.gate,
    /** Що зайнято на дорозі просто зараз: [{ s, lat0, lat1, s0, s1 }] */
    blocks: herd.blocks,
    /**
     * Раз на кадр, після traffic.update. x, z, speed – тягач; hours 0…24; snow, rain 0…1; player – traffic.player; cars – traffic.sim.cars; eye – камера, якщо вона далеко від тягача
     */
    update(dt, { x, z, speed = 0, hours = 12, snow = world.snow ?? 0, rain = world.wetness ?? 0, player = null, cars = null, eye = null }) {
      eyeX = x; eyeZ = z; me.x = x; me.z = z; me.speed = speed; me.hours = hours; me.snow = snow; me.parts = player?.parts ?? null;
      herd.update(dt, player, { hours, snow, rain, cars }); flock.begin(eye?.x ?? x, eye?.z ?? z); men.begin(eye?.x ?? x, eye?.z ?? z, false); stick.visible = false;
      if (herd.phase === 'none') { if (looks.size) looks.clear(); } else for (const c of herd.list) c.kind === 'man' ? Math.hypot(c.x - x, c.z - z) < 420 && man(c, dt) : cow(c, dt);
      life.update(dt, me, show); flock.end(); men.end();
    },
    dispose() { root.removeFromParent(); flock.dispose(); men.dispose(); stick.geometry.dispose(); stick.material.dispose(); looks.clear(); }
  };
}
