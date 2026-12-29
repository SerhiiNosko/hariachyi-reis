// Дорожні ситуації у світі. Місця для них (places) і вигляд дорожніх робіт: знаки, тимчасові світлофори, конуси, огорожа, каток, свіжий асфальт, робітники.
// Розміри ділянки дає потік: { id, s, dir, s0, s1, lat, limitKmh } – тут їх не рахують. Конуси й знаки падають від дотику (knock.js), огорожа й каток тверді.
import * as THREE from 'three';
import { Builder } from './build.js';
import { SignMesh } from './signs.js';
import { dodge } from './crew.js';
import { fairsOf } from './fair.js';
import { createWorkers } from '../people/workers.js';

const mod = (a, L) => ((a % L) + L) % L;
/** Скільки граней знаків тримаємо про запас у спільній сітці знаків */
export const FACES = 16;

/**
 * Як поділено ділянку робіт, у метрах від початку за напрямком dir (чию смугу закрито): 0 – стоп-лінія цього напрямку, len – стоп-лінія зустрічного.
 * open…close – де лівий ряд машин уже перелаштувався: між ними конуси, [from, to] – огорожа, каток і латка. Однаково для вигляду, потоку й автопілота.
 */
export function worksPlan({ s0, s1, dir, lat }, L) {
  const len = mod(s1 - s0, L), open = Math.min(40, len * 0.3), close = len - Math.min(28, len * 0.22);
  return { len, open, close, from: open + 15, to: close - 9, side: Math.sign(lat || dir), at: v => mod(dir > 0 ? s0 + v : s1 - v, L) };
}

/** Рівний відрізок дороги: 90 км/год, далеко від вузлів, дворів, зупинок і мостів, без крутих кривих. far – до вузлів і дворів, stop – до зупинок, r – найменший радіус, half – на скільки метрів в обидва боки він потрібен */
export function openRoad(roads, { far, stop, r, half, step = 20, hole = 45 }) {
  const { L, wrapD, network: net } = roads, o = {}, out = [], near = (list, s, pad) => list.some(t => Math.abs(wrapD(t.s, s)) < (t.half ?? 0) + pad), herds = roads.map.herds ?? [];
  for (let s = 0; s < L; s += step) {
    if (near(net.controls, s, far) || near(net.stops, s, stop) || near(net.bridges, s, 60 + half) || near(roads.pockets, s, 60 + half) || near(net.towns, s, 60 + half) || near(net.holes ?? [], s, hole) || near(herds, s, 200)) continue;
    if (roads.branches.some(f => Math.abs(wrapD(f.s, s)) < far) || roads.spans?.some(q => mod(s - q.s0 + 80, L) < q.s1 - q.s0 + 160) || roads.map.slabs && Math.abs(wrapD(roads.nearestRing(...roads.map.slabs.near).s, s)) < roads.map.slabs.half + half) continue;
    let ok = true; for (let d = -half; d <= half && ok; d += 15) { net.at(mod(s + d, L), o); ok = Math.abs(o.k ?? 0) <= 1 / r && !o.village && o.limitKmh >= 90; } if (ok) out.push(s);
  }
  return out;
}

/** Де може бути кожна ситуація: [{ s, dir }]. both (лише works) – місце годиться й тоді, коли закрито смугу гравця. */
export function situationPlaces(roads) {
  const memo = new Map(), both = list => list.flatMap(q => [1, -1].map(dir => ({ ...q, dir })));
  const make = {
    works() { const wide = new Set(openRoad(roads, { far: 350, stop: 150, r: 500, half: 150 })); return both(openRoad(roads, { far: 250, stop: 150, r: 200, half: 90 }).map(s => ({ s, both: wide.has(s) }))); },
    bump: () => both(openRoad(roads, { far: 160, stop: 90, r: 250, half: 60 }).map(s => ({ s }))),
    wedding: () => both(openRoad(roads, { far: 200, stop: 90, r: 200, half: 60, hole: 0 }).map(s => ({ s }))),
    /** Ярмарок: ділянки, відведені в селах (villages[].fair); dir – бік дороги */
    fair: () => fairsOf(roads.zones, roads.L).map(({ s, dir }) => ({ s, dir }))
  };
  return id => { if (!Object.hasOwn(make, id)) return []; if (!memo.has(id)) memo.set(id, make[id]()); return memo.get(id); };
}

const ORANGE = '#e8501c', WHITE = '#efeee8', RED = '#c3271f', BLACK = '#1d1e20', YELLOW = '#e3a51d', ZINC = { rough: 0.45, metal: 0.6 }, GLOSS = { rough: 0.45 };
function cone(b, seg) {
  b.box(0, 0, 0, 0.4, 0.035, 0.4, BLACK); const R = y => 0.15 - 0.12 * (y - 0.03) / 0.72;
  for (const [y0, y1, c] of seg > 8 ? [[0.03, 0.27, ORANGE], [0.27, 0.42, WHITE], [0.42, 0.53, ORANGE], [0.53, 0.63, WHITE], [0.63, 0.75, ORANGE]] : [[0.03, 0.3, ORANGE], [0.3, 0.55, WHITE], [0.55, 0.75, ORANGE]]) b.lathe(0, 0, 0, [[R(y0), y0], [R(y1), y1]], seg, c, GLOSS);
  b.lathe(0, 0, 0, [[0.03, 0.75], [0, 0.752]], seg, ORANGE, GLOSS);
}
/** Водоналивний блок огорожі 1,5 м завдовжки */
function block(b, x, col) { b.box(x, 0, 0, 1.46, 0.16, 0.52, col, GLOSS); b.quad([x - 0.73, 0.16, 0.26], [x + 0.73, 0.16, 0.26], [x + 0.73, 0.8, 0.11], [x - 0.73, 0.8, 0.11], col, GLOSS); b.quad([x + 0.73, 0.16, -0.26], [x - 0.73, 0.16, -0.26], [x - 0.73, 0.8, -0.11], [x + 0.73, 0.8, -0.11], col, GLOSS); b.box(x, 0.8, 0, 1.46, 0.08, 0.22, col, { ...GLOSS, skip: 'b' }); for (const e of [-1, 1]) { const q = [[x + e * 0.73, 0.16, 0.26], [x + e * 0.73, 0.16, -0.26], [x + e * 0.73, 0.8, -0.11], [x + e * 0.73, 0.8, 0.11]]; b.quad(...(e > 0 ? q : q.reverse()), col, GLOSS); } }
/** Дорожній каток із двома вальцями: власна модель без марки; уперед – місцеве −z */
function roller(b, seg) {
  for (const z of [-0.92, 0.92]) { b.rod([-0.56, 0.38, z], [0.56, 0.38, z], 0.38, seg, '#8b8f92', { ...ZINC, caps: 1 }); for (const e of [-1, 1]) b.beam([e * 0.62, 0.38, z], [e * 0.62, 0.86, z * 0.72], 0.05, 0.14, '#2c2e31'); }
  b.box(0, 0.56, 0, 1.02, 0.4, 1.18, YELLOW, GLOSS); b.box(0, 0.82, -0.86, 1.1, 0.34, 0.86, YELLOW, { ...GLOSS, skip: '' }); b.box(0, 0.82, 0.86, 1.1, 0.34, 0.86, YELLOW, { ...GLOSS, skip: '' }); b.box(0, 0.78, 0, 1.3, 0.05, 1, '#2c2e31'); b.box(0, 1.16, 0.62, 0.92, 0.1, 0.36, BLACK);
  b.box(0, 0.96, 0.24, 0.5, 0.14, 0.46, BLACK); b.box(0, 1.1, 0.46, 0.5, 0.42, 0.1, BLACK); b.beam([0, 0.96, -0.5], [0, 1.42, -0.3], 0.07, 0.07, '#2c2e31'); b.box(0, 1.4, -0.28, 0.36, 0.04, 0.3, BLACK, { skip: '' });
  for (const x of [-0.5, 0.5]) for (const z of [-0.6, 0.72]) b.box(x, 0.82, z, 0.05, 1.42, 0.05, '#2c2e31'); b.box(0, 2.22, 0.06, 1.26, 0.07, 1.62, YELLOW, { ...GLOSS, skip: '' }); b.cyl(0.42, 2.29, 0.6, 0.07, 0.13, 6, '#f08a1c', { emit: 0.7 });
}
/** Тимчасовий світлофор на візку: лінзи додає lightHeads, тут стійка й корпус */
function lightCart(b) {
  b.box(0, 0.06, 0, 0.72, 0.34, 0.6, YELLOW, GLOSS); for (const x of [-0.3, 0.3]) b.box(x, 0, 0, 0.07, 0.12, 0.72, BLACK); b.cyl(0, 0.4, 0, 0.045, 1.55, 6, '#8d9296', ZINC); b.box(0, 1.9, 0, 0.36, 1.06, 0.2, '#16181a', { rough: 0.5, skip: '' });
  for (let k = 0; k < 3; k++) b.box(0, 2.88 - k * 0.32, 0.2, 0.3, 0.02, 0.22, '#16181a', { rough: 0.5, skip: '' });
}

export function createWorks({ roads, terrain, colliders, knock, signs, atlas, heads, material, root, quality }) {
  const low = quality.id === 'low', high = quality.id === 'high', seg = high ? 10 : low ? 5 : 6, F = atlas.face, { L } = roads, o = {}, men = low ? null : createWorkers({ root, quality, max: 2 }), crew = [], solid = [], falls = [];
  // усі грані, які можуть знадобитися, мають бути в атласі ще до того, як з нього зроблено текстуру (reserve у signs.js)
  let now = null, mesh = null, src = null, plan = null, time = 0;
  const on = (s, lat) => { roads.at(mod(s, L), lat, o); o.y = roads.ribbonHeight(o.x, o.z) ?? terrain.heightAt(o.x, o.z); return o; };
  function clear() {
    for (const t of falls) knock.remove(t); for (const c of solid) colliders.remove(c); falls.length = solid.length = crew.length = 0;
    if (mesh) { mesh.removeFromParent(); mesh.geometry.dispose(); mesh = null; } signs.fill(null); for (const d of [1, -1]) for (let k = 0; k < 3; k++) heads.place('works:' + d, k, null);
    if (men) { men.begin(0, 0); men.end(); } now = plan = src = null;
  }
  function build(q) {
    const p = plan = worksPlan(q, L), b = src = new Builder(), T = new SignMesh(), { side } = p, dir = q.dir > 0 ? 1 : -1, hOf = d => (d > 0 ? o.h : o.h + Math.PI);
    /** Рамка на ділянці: v – м від стоп-лінії за напрямком dir, lat – від осі, додатний до закритого краю; d – куди дивиться водій, для якого предмет */
    const put = (v, lat, d, fn) => { on(p.at(v), side * lat); const h = hOf(d), { x, y, z } = o; b.push(x, y, z, h); fn(x, y, z, h); b.pop(); };
    const soft = (kind, x, y, z, h, H, from, r, sign, extra) => { const parts = [{ src: b, from, to: b.count }]; if (sign !== undefined && T.count > sign) parts.push({ src: signs, from: signs.base + sign, to: signs.base + T.count }); if (extra) parts.push(extra); falls.push(knock.add({ kind, x, y, z, h, H, r, flat: kind === 'sign' }, parts)); };
    const hard = (v, lat, hw, hl) => { on(p.at(v), side * lat); solid.push(colliders.add(o.x, o.z, hw, hl, o.h, 'barrier')); };
    // ── знаки: 1.37 двічі (за 210 і 60 м), світлофор і звуження, обмеження, а за ділянкою – кінець обмежень ──
    const busy = (x, z) => knock.items.some(t => { const r = t.kind === 'sign' || t.kind === 'board' ? 13 : t.kind === 'post' ? 7 : 0; return r && Math.hypot(t.x - x, t.z - z) < r; }), post = (d, back, faces) => {
      const start = d === dir ? -back : p.len + back, tries = [0, 8, -8, 15, -15, 22, -22, 30, -30, 42, -42].map(e => start + e), ok = v => { const s = p.at(v); on(s, 0); if (roads.bridgeAt(s) || roads.nearBranch(s, 24)) return false; const lat = d * 6.9; roads.at(mod(s, L), lat, o); return !busy(o.x, o.z); }, v = tries.find(ok) ?? start;
      put(v, d * side * 6.9, d, (x, y, z, h) => { const from = b.count, g = T.count; let top = 0.95; b.box(0, 0, -0.06, 0.62, 0.08, 0.5, BLACK).box(0, 0.08, -0.06, 0.05, top + faces.reduce((a, r) => a + 0.9 / r.a + 0.05, 0) - 0.1, 0.04, '#a9adb0', ZINC); for (const r of [...faces].reverse()) { const hh = 0.9 / r.a; T.add(r, x, y + top + hh / 2, z, h, 0.9); b.box(0, top + hh * 0.25, -0.02, 0.44, hh * 0.4, 0.02, '#8e9396', { ...ZINC, skip: 's' }); top += hh + 0.05; } soft('sign', x, y, z, h, top, from, 0.12, g); });
    };
    for (const d of [dir, -dir]) { post(d, 210, [F.works()]); post(d, 135, [F.lightAhead(), F.narrow(d === dir ? 1 : -1)]); post(d, 60, [F.works(), F.limit(q.limitKmh ?? 50)]); post(d, -p.len - 22, [F.endAll()]); }
    // ── стоп-лінії й світлофори ──
    for (const d of [dir, -dir]) {
      const v = d === dir ? 0 : p.len, e = d === dir ? 1 : -1, y0 = 0.024, line = [[0.25, -0.2], [3.55, -0.2], [3.55, 0.2], [0.25, 0.2]].map(([a, c]) => { on(p.at(v - c), side * e * a); return [o.x, o.y + y0, o.z]; }), up = (line[1][2] - line[0][2]) * (line[2][0] - line[0][0]) - (line[1][0] - line[0][0]) * (line[2][2] - line[0][2]) > 0; b.quad(...(up ? line : line.reverse()), '#d9d8d2', { rough: 0.6 });
      const free = [3, 4.5, 6, 1.8].find(q => { on(p.at(v + e * q), side * e * 6.2); return !knock.items.some(w => Math.hypot(w.x - o.x, w.z - o.z) < 1); }) ?? 3;      // не на сигнальному стовпчику
      put(v + e * free, e * 6.2, d, (x, y, z, h) => { const from = b.count, id = 'works:' + d, stand = () => { for (let k = 0; k < 3; k++) heads.place(id, k, [x + Math.sin(h) * 0.12, y + 2.76 - k * 0.32, z + Math.cos(h) * 0.12, h]); }; lightCart(b); stand(); soft('sign', x, y, z, h, 3, from, 0.36, undefined, { set() { for (let k = 0; k < 3; k++) heads.place(id, k, null); }, reset: stand }); });
    }
    // ── конуси: клин, ряд уздовж осі, клин назад ──
    const row = [], gap = low ? 9 : 5; for (let i = 0; i < 5; i++) row.push([p.open + i * 3, 3.75 - i * 0.85]); for (let v = p.open + 12 + gap; v < p.close - 9; v += gap) row.push([v, 0.35]); for (let i = 0; i < 4; i++) row.push([p.close - 9 + i * 3, 0.35 + i * 1.1]);
    for (const [v, lat] of row) put(v, lat, dir, (x, y, z, h) => { const from = b.count; cone(b, seg); soft('cone', x, y, z, h, 0.75, from, 0.16); });
    // ── огорожа з обох кінців закритої смуги; перший ряд – зі щитом «напрямок повороту» ──
    const wall = (v, d) => { put(v, 2.35, d, (x, y, z, h) => { [-0.75, 0.75].forEach((q0, i) => block(b, q0, i ? WHITE : RED)); if (d !== dir) return; const r = F.chevron(1); T.add(r, x, y + 1.32, z, h, 2); b.box(0, 0.98, -0.02, 1.98, 0.69, 0.03, '#777c7f', { ...ZINC, skip: 's' }); for (const q of [-0.7, 0.7]) b.box(q, 0.8, -0.05, 0.05, 0.85, 0.04, '#a9adb0', ZINC); }); hard(v, 2.35, 1.5, 0.28); };
    wall(p.from, dir); wall(p.to, -dir);
    // ── полотно: свіжий гарячий асфальт і ще не закладена фрезерована смуга ──
    const a = p.from + 5, e = p.to - 3, cut = a + (e - a) * 0.66, strip = (v0, v1, col, opt, lift) => { const n = Math.max(1, Math.round((v1 - v0) / 4)), Q = (v, lat) => { on(p.at(v), side * lat); return [o.x, o.y + lift, o.z]; }; for (let i = 0; i < n; i++) { const g0 = v0 + (v1 - v0) * i / n, g1 = v0 + (v1 - v0) * (i + 1) / n, c = [Q(g0, 0.62), Q(g0, 3.55), Q(g1, 3.55), Q(g1, 0.62)]; b.quad(...c, col, opt); } };
    strip(a, cut, '#202123', { rough: 0.96 }, 0.03); strip(cut, e, '#5a5854', { tex: 1, rough: 1, scale: 1.4 }, 0.022);
    // ── каток, купа суміші, робітники ──
    const at = a + (cut - a) * 0.42; if (!low) { put(at, 2.1, dir, () => roller(b, high ? 16 : 8)); hard(at, 2.1, 0.7, 1.45); }
    put(cut + 1.2, 2.3, dir, () => b.lathe(0, 0, 0, [[0.95, 0.02], [0.72, 0.24], [0.34, 0.44], [0, 0.5]], high ? 12 : 7, '#1f2022', { rough: 0.9 }));
    if (men) for (const [v, lat, turn, look] of [[cut - 0.7, 1.35, Math.PI + 0.5, 0.1], [cut + 3.1, 2.9, 0.35, 0.62]]) { on(p.at(v), side * lat); const h = hOf(dir); crew.push({ x: o.x, y: o.y, z: o.z, h: h + turn, look, sx: Math.cos(h), sz: -Math.sin(h), k: 0 }); }
    mesh = b.out = new THREE.Mesh(b.geometry(), material); mesh.name = 'works'; mesh.matrixAutoUpdate = false; mesh.castShadow = quality.shadows; mesh.receiveShadow = true; root.add(mesh); signs.fill(T);
    on(p.at((p.from + p.to) / 2), 0); plan.x = o.x; plan.z = o.z;
  }
  return {
    get on() { return now; }, get plan() { return plan; }, get mesh() { return mesh; }, crew, solid, falls,
    /** Стан потоку або null. Кликати можна щокадру: поки ділянка та сама, нічого не робиться */
    set(q) {
      if (!q || q.id !== 'works' || !Number.isFinite(q.s0) || !Number.isFinite(q.s1)) { if (now) clear(); return; }
      if (now && now.s0 === q.s0 && now.s1 === q.s1 && now.dir === q.dir) return; if (now) clear(); now = { s0: q.s0, s1: q.s1, dir: q.dir }; build(q);
    },
    /** Робітники працюють, поки ми ближче ніж 320 м. Якщо вантажівка заїхала на закриту смугу й наближається, відходять на узбіччя */
    update(dt, focus, box) {
      if (!now || !men) return; time += dt; const near = Math.hypot(focus.x - plan.x, focus.z - plan.z) < 320; if (!near && !men.shown) return; men.begin(focus.x, focus.z); men.shown = near;
      if (near) crew.forEach((w, id) => {
        const k = dodge(w, box, dt) * 4.2, moving = w.k > 0.02 && w.k < 0.98; men.add({ x: w.x + w.sx * k, y: w.y, z: w.z + w.sz * k, h: w.h, job: w.k > 0.02 ? 'stand' : 'shovel', t: moving ? time * 2 : time, look: w.look, id });
      });
      men.end();
    },
    dispose() { clear(); men?.dispose(); }
  };
}
