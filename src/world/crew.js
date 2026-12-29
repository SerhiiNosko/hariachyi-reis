// Люди дорожніх ситуацій: стоять, розмовляють, а коли на них їде вантажівка – відходять убік. Фігури – src/people/passers.js.
import * as THREE from 'three';
import { createPassers, dress } from '../people/passers.js';

/** Крок убік: p.k 0…1 – наскільки людина відійшла. box – тягач { x, z, heading, speed } або null */
export function dodge(p, box, dt) {
  let want = 0; if (box && Math.abs(box.speed ?? 0) > 0.3) { const dx = p.x - box.x, dz = p.z - box.z, u = dx * Math.cos(box.heading) - dz * Math.sin(box.heading), f = -(dx * Math.sin(box.heading) + dz * Math.cos(box.heading)) * Math.sign(box.speed); if (Math.abs(u) < 2.4 && f > -4 && f < 8 + 2.2 * Math.abs(box.speed)) want = 1; }
  p.k += Math.max(-dt * 0.5, Math.min(dt * 1.6, want - p.k)); return p.k * p.k * (3 - 2 * p.k);
}

const REST = [0, 0.08], kinds = (list, snow) => list.map(k => { for (let i = 0; i < 400; i++) { const look = (i * 0.37) % 1; if (dress(look, snow).kind === k) return look; } return 0; });
/** Яке число look дає чоловіка й жінку: passers.js сам вирішує, хто є хто */
const pickLook = (woman, seed, snow) => { for (let i = 0; i < 200; i++) { const look = (seed * 0.317 + i * 0.0731) % 1, k = dress(look, snow).kind; if (snow ? k === (woman ? 4 : 3) : k === (woman ? 2 : 0)) return look; } return kinds([woman ? 2 : 0], snow)[0]; };
/** Рухи рук: слухає, говорить (рука ходить перед грудьми), склав руки, стоїть */
const ARMS = { listen: () => [0.04, 0.2, 0.05, 0.24, 0, 0], talk: (t, q) => { const s = Math.sin(t * 2.3 + q), w = Math.sin(t * 3.7 + q * 2); return [0.05, 0.25, 0.38 + 0.16 * s, 1.15 + 0.22 * w, 0, 0.35]; }, buy: (t, q) => [0.1, 0.5, 0.5 + 0.12 * Math.sin(t * 0.9 + q), 0.75, 0, 0.15], fold: () => [0.36, 1.42, 0.3, 1.5, 0.85, -0.8] };

/** people: [{ x, y, z, h, woman, seed, pose: 'talk'|'fold'|'listen'|'buy', turn – черга говорити 0 або 1, sx, sz – куди відступати, tall }] */
export function createCrew({ root, quality, max }) {
  const men = createPassers({ root, quality, max, figures: ['man', 'woman', 'manWinter', 'womanWinter'], wear: (look, snow) => { const { kind, tone } = dress(look, snow); return { kind: snow ? (kind === 4 ? 3 : 2) : kind === 2 ? 1 : 0, tone }; } }), M = new THREE.Matrix4(), V = new THREE.Vector3(); let list = [], shown = false, time = 0;
  return {
    get list() { return list; }, set(a) { list = a; for (const p of list) { p.k = 0; if (quality.id !== 'high') p.woman = false; }      // не на high – одна постать, один виклик
      if (!list.length) this.hide(); }, hide() { men.begin(0, 0); men.end(); shown = false; },
    update(dt, focus, box, snow, reach = 260) {
      if (!list.length) return; time += dt; const near = Math.hypot(focus.x - list[0].x, focus.z - list[0].z) < reach; if (!near && !shown) return; if (!near) { this.hide(); return; } shown = true; men.begin(focus.x, focus.z, snow);
      const turn = Math.sin(time * 0.55) > 0 ? 1 : 0; list.forEach((p, id) => {
        const k = dodge(p, box, dt) * 2.6, sway = Math.sin(time * 0.7 + id * 2) * 0.05, pose = p.k > 0.05 ? 'listen' : p.turn === undefined ? p.pose ?? 'listen' : p.turn === turn ? 'talk' : p.pose ?? 'listen', s = p.tall ?? (p.woman ? 0.95 : 1.01);
        M.makeRotationY(p.h + sway).scale(V.set(s, s, s)).setPosition(p.x + (p.sx ?? 0) * k, p.y, p.z + (p.sz ?? 0) * k); if (p.look === undefined || p.snow !== snow) { p.look = pickLook(p.woman, p.seed ?? id + 1, snow); p.snow = snow; } men.add(M, id, p.look, REST, REST, 0, ARMS[pose](time, id));
      });
      men.end();
    },
    dispose() { men.dispose(); }
  };
}
