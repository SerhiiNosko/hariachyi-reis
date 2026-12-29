// Дорожня ситуація «дрібна пригода»: на узбіччі дві машини, знак аварійної зупинки, сліди гальм, уламки бампера, люди спокійно розмовляють. Усі цілі.
// Самі машини ставить потік (src/traffic) за позами з bumpPlan; тут – усе довкола них.
import * as THREE from 'three';
import { Builder } from './build.js';
import { createCrew } from './crew.js';

const mod = (a, L) => ((a % L) + L) % L;
/**
 * Поза кожного учасника пригоди: s – пікет, lat – від осі зі знаком, turn – поворот відносно напрямку руху dir (додатний – ліворуч). dir – на чиєму узбіччі стоять.
 * rear вдарив front ззаду. patrol – не обов'язковий. s0…s1 – усе, що стоїть, разом із трикутником, за зростанням s; edge – на якій відстані від осі починається зайняте: потік лишає до нього метр. Функція без THREE: та сама для вигляду, потоку й автопілота
 */
export function bumpPlan({ s, dir }, L) {
  const d = dir > 0 ? 1 : -1, at = (v, lat, turn = 0) => ({ s: mod(s + v * d, L), lat: lat * d, turn });
  return { dir: d, front: at(5.1, 5.42, -0.02), rear: at(0, 5.5, -0.07), patrol: at(-10.5, 5.45, 0), sign: at(-42, 5.3), people: [at(8.7, 5.75), at(10, 6.05), at(4.2, 7.35)], s0: mod(s + (d > 0 ? -43 : -11), L), s1: mod(s + (d > 0 ? 11 : 43), L), edge: 4.3 };
}

/** Знак аварійної зупинки: червоний трикутник 45 см на ніжках, уночі світиться від фар */
function triangle(b) {
  const R = 0.26, c = [0, 1, 2].map(i => [Math.sin(i * 2.0944) * R, 0.3 + Math.cos(i * 2.0944) * R]), o = { rough: 0.35, emit: -0.7, skip: '' };
  for (let i = 0; i < 3; i++) { const [x0, y0] = c[i], [x1, y1] = c[(i + 1) % 3]; b.beam([x0, y0, 0], [x1, y1, 0], 0.012, 0.055, '#d8231b', o); b.beam([x0 * 0.72, 0.3 + (y0 - 0.3) * 0.72, 0.001], [x1 * 0.72, 0.3 + (y1 - 0.3) * 0.72, 0.001], 0.01, 0.03, '#ff6a2a', o); }
  for (const e of [-1, 1]) b.beam([e * 0.1, 0.17, 0], [e * 0.16, 0, e * 0.16], 0.014, 0.014, '#6d7276', { rough: 0.5, metal: 0.6 }); b.beam([-0.2, 0.02, -0.16], [0.2, 0.02, 0.16], 0.02, 0.014, '#6d7276', { rough: 0.5, metal: 0.6 });
}

export function createBump({ roads, terrain, knock, material, root, quality }) {
  const { L } = roads, o = {}, crew = createCrew({ root, quality, max: 3 }), low = quality.id === 'low', falls = []; let now = null, mesh = null;
  const on = (s, lat) => { roads.at(mod(s, L), lat, o); o.y = roads.ribbonHeight(o.x, o.z) ?? NaN; const g = terrain.heightAt(o.x, o.z); if (!(o.y > g)) o.y = g; return o; };
  function clear() { for (const t of falls) knock.remove(t); falls.length = 0; mesh.removeFromParent(); mesh.geometry.dispose(); mesh = null; crew.set([]); now = null; }
  function build(q) {
    const p = bumpPlan(q, L), d = p.dir, b = new Builder(), h0 = () => (d > 0 ? o.h : o.h + Math.PI);
    on(p.sign.s, p.sign.lat); { const { x, y, z } = o, h = h0(), from = b.count; b.push(x, y, z, h); triangle(b); b.pop(); falls.push(knock.add({ kind: 'cone', x, y, z, h, H: 0.56, r: 0.2, flat: true }, [{ src: b, from, to: b.count }])); }
    // сліди гальм: дві смуги зі своєї смуги руху на узбіччя, туди, де стоїть задня машина
    const V = v => [mod(p.rear.s + v * d, L), t => { on(mod(p.rear.s + v * d, L), t * d); return [o.x, o.y + 0.012, o.z]; }], path = v => { const u = Math.min(1, Math.max(0, (v + 26) / 24)); return 2 + 3.42 * u * u * (3 - 2 * u); };
    for (const e of [-0.72, 0.72]) for (let v = -26; v < -3; v += 1.15) { const a = path(v) + e, c = path(v + 1.15) + e, w = 0.045 + 0.045 * Math.min(1, (v + 26) / 9); if (c > 4.35) break; const P0 = V(v)[1], P1 = V(v + 1.15)[1]; b.quad(P0(a - w), P0(a + w), P1(c + w), P1(c - w), v < -21 ? '#4b4a49' : v < -16 ? '#403f3f' : '#373737', { rough: 1 }); }
    if (!low) for (const [v, lat, r, col] of [[2.35, 4.7, 0.3, '#23262a'], [2.7, 5.2, 1.1, '#8a1f1c'], [2.1, 5.9, 2, '#c9ccce'], [1.6, 4.3, 0.7, '#23262a'], [3, 4.9, 1.7, '#d98a2a'], [0.9, 4.1, 2.6, '#c9ccce']]) { on(mod(p.rear.s + v * d, L), lat * d); b.push(o.x, o.y + 0.004, o.z, o.h + r); b.box(0, 0, 0, 0.13 + 0.05 * Math.sin(r * 9), 0.02, 0.07, col, { rough: 0.4 }); b.pop(); }
    mesh = b.out = new THREE.Mesh(b.geometry(), material); mesh.name = 'bump'; mesh.matrixAutoUpdate = false; mesh.castShadow = quality.shadows; mesh.receiveShadow = true; root.add(mesh);
    // водії розмовляють перед передньою машиною, де їх видно з дороги; пасажир стоїть збоку й дивиться на них
    const free = (s, lat) => { on(s, lat); return !knock.items.some(t => Math.hypot(t.x - o.x, t.z - o.z) < 0.7 + t.r); }, spots = p.people.map(m => { const t = [0, 0.7, -0.7, 1.4, 2.1].find(e => free(m.s + e * 0.4 * d, m.lat + e * 0.5 * d)) ?? 0; on(m.s + t * 0.4 * d, m.lat + t * 0.5 * d); return { x: o.x, y: terrain.heightAt(o.x, o.z), z: o.z, sx: Math.cos(o.h) * d, sz: -Math.sin(o.h) * d }; });
    const look = (a, to) => Math.atan2(-(to.x - a.x), -(to.z - a.z)), [A, B, C] = spots, mid = { x: (A.x + B.x) / 2, z: (A.z + B.z) / 2 };
    crew.set([{ ...A, h: look(A, B), seed: 3, turn: 0 }, { ...B, h: look(B, A), seed: 7, woman: true, turn: 1, pose: 'fold' }, { ...C, h: look(C, mid), seed: 11, pose: 'fold' }].slice(0, low ? 2 : 3));
  }
  return {
    get on() { return now; }, get mesh() { return mesh; }, crew, falls,
    set(q) { if (!q || q.id !== 'bump' || !Number.isFinite(q.s)) { if (now) clear(); return; } if (now && now.s === q.s && now.dir === q.dir) return; if (now) clear(); now = { s: q.s, dir: q.dir }; build(q); },
    update(dt, focus, box, snow) { if (now) crew.update(dt, focus, box, snow); },
    dispose() { if (now) clear(); crew.dispose(); }
  };
}
