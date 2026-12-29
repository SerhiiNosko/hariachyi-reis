// Камери вантажівки: ззаду, кабіна, капот, бампер, спереду, збоку-кіно. Усі фільтри – exp(−k·dt), тож плавність не залежить від частоти кадрів.
import * as THREE from 'three';
import { TRACTOR_BOX, DIM } from './config.js';

export const CAMERA_MODES = ['chase', 'cabin', 'hood', 'bumper', 'front', 'cine'];
/** Око водія й точка капота в системі тягача (задня вісь – нуль). Кермо ліворуч. */
export const EYE = new THREE.Vector3(-0.56, 2.50, -3.62);
const HOOD = new THREE.Vector3(0, 2.05, -5.28), NOSE = DIM.wheelbase + DIM.frontOverhang;
/** Камера бампера: збоку від кабіни, за рогом бампера й перед колесом, тож колеса й арки не видно; turn – на стільки повернута до кабіни */
const BUMPER = { x: -1.9, y: 0.74, z: -4.25, turn: 0.1 };
/** Камера спереду: ліворуч перед бампером, у межах своєї смуги (зустрічні минають її). Якщо там перешкода, під'їжджає до дверей: near – найближче місце */
const FRONT = { x: -1.95, z: -NOSE - 4.9, y: 1.3, near: { x: -2.15, z: -4.4 }, fov: 46 };

export function createCameras({ truck, world }) {
  const target = new THREE.Vector3(), pos = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), tmp = new THREE.Vector3(), m = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
  const hits = [];
  let mode = 0, fresh = true, yaw = 0, dist = 19, high = 5.4, back = 0, look = 0, pull = 1, sway = 0, userYaw = 0, userPitch = 0, near0 = null, far0 = null, slow = 0, wide = 0, lens = 50, surge = 0, pace = 0, gap = 1, room = 1, rise = 0, turnF = 0, tiltF = 0, place = 0, tight = 0, calm = 0;
  const LIVE = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ? 0 : 1;   // хто просить менше руху – без відставання камери й зміни кута в кабіні
  const cine = { t: 0, shot: -1, next: 0, side: -1, x: 0, y: 0, z: 0, check: 0, bad: 0 };
  const ease = (v, t, k, dt) => t + (v - t) * Math.exp(-k * dt);
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

  // поштовх від удару: камера коротко їде до перешкоди, як голова водія, і повертається; f, z – частота, Гц, і згасання
  const jolt = { x: 0, z: 0, vx: 0, vz: 0, n: 0, vn: 0, t: 9, k: 0 }, W = 2 * Math.PI * 2.4, Z = 0.42, V1 = W * Math.exp(Z / Math.sqrt(1 - Z * Z) * Math.acos(Z)), REACH = { cabin: 0.12, hood: 0.10, bumper: 0.10, front: 0.10, chase: 0.38, cine: 0.10 }, NOD = { cabin: 0.055, hood: 0.02, bumper: 0.02, front: 0.008, chase: 0.008, cine: 0.004 };
  function shake(cam, dt, name) {
    if (jolt.t > 2) return; jolt.t += dt; const h = Math.min(dt, 0.05) / 4; for (let i = 0; i < 4; i++) for (const [a, v] of [['x', 'vx'], ['z', 'vz'], ['n', 'vn']]) { jolt[v] -= (W * W * jolt[a] + 2 * Z * W * jolt[v]) * h; jolt[a] += jolt[v] * h; }
    const r = REACH[name], b = Math.sin(jolt.t * 74) * Math.exp(-jolt.t * 11) * jolt.k * r * 0.22; cam.position.x += jolt.x * r; cam.position.z += jolt.z * r; cam.position.y += b; cam.rotateX(-jolt.n * NOD[name]);
  }

  function setLens(cam, fov, near) {
    if (Math.abs(cam.fov - fov) > 0.02 || cam.near !== near) { cam.fov = fov; cam.near = near; cam.updateProjectionMatrix(); }
  }

  /** Де відрізок уперше входить у прямокутник перешкоди: 0…1, а 2 – не перетинає. */
  function entry(b, x0, z0, x1, z1, pad) {
    const c = Math.cos(b.heading), s = Math.sin(b.heading), ax = x0 - b.x, az = z0 - b.z, dx = x1 - x0, dz = z1 - z0;
    const ox = ax * c - az * s, oz = ax * s + az * c, rx = dx * c - dz * s, rz = dx * s + dz * c, hx = b.hw + pad, hz = b.hl + pad;
    let t0 = 0, t1 = 1;
    for (let k = 0; k < 2; k++) {
      const o = k ? oz : ox, r = k ? rz : rx, h = k ? hz : hx;
      if (Math.abs(r) < 1e-6) { if (Math.abs(o) > h) return 2; continue; }
      const a = (-h - o) / r, d = (h - o) / r; t0 = Math.max(t0, Math.min(a, d)); t1 = Math.min(t1, Math.max(a, d));
    }
    return t0 < t1 ? t0 : 2;
  }

  /** Частка відстані до камери, вільна від будівель (0,25…1). */
  function clearance(x0, z0, x1, z1) {
    const n = world.collidersNear ? world.collidersNear((x0 + x1) / 2, (z0 + z1) / 2, 14, hits) : 0;
    let best = 1;
    for (let i = 0; i < n; i++) { if (hits[i].kind !== 'building') continue; const t = entry(hits[i], x0, z0, x1, z1, 0.6); if (t > 0 && t < best) best = t; }
    return Math.max(0.25, best);
  }

  function chase(cam, dt, p, st) {
    const want = p.psi + wrap(p.psiT - p.psi) * 0.4, sp = Math.abs(st.speed);
    if (fresh) { yaw = want; pull = 1; back = 0; }
    yaw = yaw + wrap(want - yaw) * (1 - Math.exp(-(1.6 + sp * 0.09) * dt));
    back = ease(back, st.speed < -0.2 || st.gear < 0 ? 1 : 0, 1.4, dt);
    // на розгоні тягач трохи від'їжджає вперед, на гальмуванні камера його наздоганяє: різниця між швидкістю й нею ж, згладженою за секунду
    slow = fresh ? st.speed : ease(slow, st.speed, 0.9, dt); pace = fresh ? sp : ease(pace, sp, 8, dt); surge = fresh ? 0 : ease(surge, 0.8 * Math.tanh((st.speed - slow) * 0.55), 5, dt);   // згладжено: швидкість міняється кроками фізики, а не кадрами
    dist = 20.6 + pace * 0.12 + back * 2.5 + LIVE * surge * (1 - back); high = 5.3 + sp * 0.03 + back * 4.2;
    const cx = st.x, cz = st.z, a = yaw + userYaw, sx = Math.sin(a), sz = Math.cos(a);
    pull = ease(pull, clearance(cx, cz, cx + sx * dist, cz + sz * dist), 5, dt);
    const d = dist * pull;
    pos.set(cx + sx * d, st.y + high + (1 - pull) * 5 + userPitch * 6, cz + sz * d);
    pos.y = Math.max(pos.y, world.heightAt(pos.x, pos.z) + 1.3);
    // дивитися трохи вперед дорогою, а заднім ходом – на корму
    const f = 5.5 - back * 15;
    target.set(cx - sx * f, st.y + 1.9 - back * 0.9, cz - sz * f);
    lens = ease(fresh ? 50 : lens, 50 + 12 * Math.min(1, sp / 25) ** 1.25, 2.2, dt); setLens(cam, lens, near0);
    cam.position.copy(pos); cam.up.copy(UP); cam.lookAt(target);
  }

  function inside(cam, dt, p, st, point, node, fov, near, turn = 0) {
    node.updateWorldMatrix(true, false);
    cam.position.copy(point).applyMatrix4(node.matrixWorld);
    const sp = Math.abs(st.speed);
    look = ease(fresh ? 0 : look, THREE.MathUtils.clamp(p.delta * 0.55, -0.3, 0.3) * Math.min(1, 0.35 + sp / 12), 3.2, dt);
    sway = ease(fresh ? 0 : sway, -p.leanT * 0.4, 4, dt);
    // голова частково гасить нахили кабіни
    e.set(userPitch - (point === EYE ? 0.2 : 0.05), look + userYaw - turn - (point === EYE ? 0.05 : 0), sway, 'YXZ'); q.setFromEuler(e);
    m.extractRotation(node.matrixWorld); cam.quaternion.setFromRotationMatrix(m).multiply(q);
    // у кабіні й на капоті кут трохи ширшає зі швидкістю: дорога по боках біжить швидше
    { const w = LIVE * THREE.MathUtils.smoothstep(sp, 7, 24) * 3; wide = fresh ? w : ease(wide, w, 1.2, dt); } setLens(cam, fov + wide, near);
  }

  // st.x, st.z – середина тягача, а точки камер рахуються від задньої осі: зсув TRACTOR_BOX.c
  // місця камери спереду за бажанням: ліворуч, праворуч, ліворуч угорі (над легковиками)
  const PLACES = [[1, 0], [-1, 0], [1, 1]];
  /** Скільки шляху камери від (x0, z0) до (x1, z1) вільно: 0…1; high – камера вища за легковик і огорожу. Рахуються всі перешкоди, і машини теж: main додає їх до world.collidersNear */
  function free(x0, z0, x1, z1, pad, high = false) {
    const n = world.collidersNear ? world.collidersNear((x0 + x1) / 2, (z0 + z1) / 2, 9, hits) : 0; let best = 1;
    for (let i = 0; i < n; i++) { const b = hits[i]; if (b.kind === 'low' || (high && b.kind !== 'building' && b.kind !== 'tree' && b.hl < 2.8)) continue; const t = entry(b, x0, z0, x1, z1, pad); if (t < best) best = t; } return best;
  }
  /** Камера бампера: стіна чи машина впритул збоку – підсунутися до кабіни, а не в стіну */
  const low = new THREE.Vector3(BUMPER.x, BUMPER.y, BUMPER.z), IN = -DIM.halfWidth - 0.12;
  function bumper(cam, dt, p, st) {
    const s = Math.sin(p.psi), c = Math.cos(p.psi), rx = st.x + s * TRACTOR_BOX.c, rz = st.z + c * TRACTOR_BOX.c, at = x => [rx + c * x + s * BUMPER.z, rz - s * x + c * BUMPER.z], t = free(...at(IN), ...at(BUMPER.x), 0.25);
    gap = fresh ? t : ease(gap, t, t < gap ? 12 : 1.5, dt); low.x = IN + (BUMPER.x - IN) * gap; low.z = BUMPER.z - 0.7 * (1 - gap); inside(cam, dt, p, st, low, truck.chassis, cam.aspect < 1.5 ? 70 : 60, near0, BUMPER.turn);
  }
  /** Камера спереду: дивиться назад на весь автопоїзд. Напрям і кут огляду – такі, щоб у кадр увійшли кабіна й хвіст причепа, тож у повороті ніщо не вилазить */
  function front(cam, dt, p, st) {
    const s0 = Math.sin(p.psi), c0 = Math.cos(p.psi), rx = st.x + s0 * TRACTOR_BOX.c, rz = st.z + c0 * TRACTOR_BOX.c, at = (x, z) => [rx + c0 * x + s0 * z, rz - s0 * x + c0 * z], N = FRONT.near, way = ([m, h]) => free(...at(N.x * m, N.z), ...at(FRONT.x * m, FRONT.z), 0.3, !!h);
    // закрито надовго – перейти на вільне місце одним кадром, а не тулитися до дверей; назад – коли ліворуч вільно вже 3 с
    let t = way(PLACES[place]); tight = t < 0.6 ? tight + dt : 0; calm = place && way(PLACES[0]) > 0.98 ? calm + dt : 0;
    if (fresh) place = 0;
    if (fresh || tight > 0.6 || calm > 3) { let best = calm > 3 ? 0 : -1, top = 0; if (best < 0) PLACES.forEach((q, i) => { const w = way(q); if (w > top + 0.15) { top = w; best = i; } }); if (best < 0) best = place; if (best !== place) { place = best; fresh = true; } tight = calm = 0; t = way(PLACES[place]); }
    const [M, H] = PLACES[place], side = free(...at(IN * M, N.z), ...at(N.x * M, N.z), 0.3, !!H);
    gap = fresh ? t : ease(gap, t, t < gap ? 9 : 1, dt); room = fresh ? side : ease(room, side, side < room ? 12 : 1.5, dt);
    const nx = IN + (N.x - IN) * room, lx = M * (nx + (FRONT.x - nx) * gap), lz = N.z + (FRONT.z - N.z) * gap, [x, z] = at(lx, lz), g = world.heightAt(x, z), y = Math.max(g, st.y - 0.6) + FRONT.y + H * 2.3; rise = fresh ? y : ease(rise, y, 5, dt);
    pos.set(x, Math.max(rise, g + 0.5), z);
    // кути в системі тягача, від напряму «точно назад»: + це в бік його правого борту
    const k = wrap(p.psiT - p.psi), hx = Math.sin(k), hz = Math.cos(k), T = DIM.tr; let a = 9, b = -9; const put = (px, pz) => { const v = Math.atan2(px - lx, Math.max(0.35, pz - lz)); a = Math.min(a, v); b = Math.max(b, v); };
    for (const w of [-1.5, 1.5]) put(w, -NOSE + 0.35); const a0 = a, b0 = b; for (const w of [-T.halfWidth, T.halfWidth]) put(w * hz + T.rear * hx, -DIM.hitch - w * hx + T.rear * hz);
    // вузький екран усього не вмістить: тоді головна кабіна, а хвіст – скільки влізе
    const most = 2 * Math.atan(Math.tan(37 / 57.3) * cam.aspect) - 0.12, span = Math.min(most, b - a), mid = THREE.MathUtils.clamp((a + b) / 2, Math.min(b0 - span / 2, (a0 + b0) / 2), Math.max(a0 + span / 2, (a0 + b0) / 2));
    const far = Math.max(1.2, -NOSE + 0.3 - lz), up = Math.atan((3.75 + st.y - pos.y) / Math.hypot(far, 1.2)), down = Math.atan((pos.y - st.y - 0.15) / Math.hypot(far, 0.7));
    const wantFov = THREE.MathUtils.clamp(Math.max(FRONT.fov, 2 * Math.atan(Math.tan(span / 2 + 0.06) / cam.aspect) * 57.3, (up + down) * 57.3 + 4), FRONT.fov, 74), tilt = (up - down) / 2;
    turnF = fresh ? mid : ease(turnF, mid, 5, dt); lens = fresh ? wantFov : ease(lens, wantFov, 5, dt); tiltF = fresh ? tilt : ease(tiltF, tilt, 5, dt);
    setLens(cam, lens, near0); cam.position.copy(pos); cam.up.copy(UP); e.set(tiltF + userPitch, p.psi + Math.PI + turnF + userYaw, 0, 'YXZ'); cam.quaternion.setFromEuler(e);
  }

  // ── кіно: точку обираємо так, щоб дерева, будинки, стовпи й схили не закривали автопоїзд ──
  const STEP = 8, N = 17, way = Array.from({ length: N }, () => ({ x: 0, y: 0, z: 0, h: 0 })), road = {}, base = [], walls = []; let nWalls = 0;
  /** Куди тягач поїде далі: точки через 8 м уздовж дороги, у своїй смузі. */
  function foresee(p, st) {
    let x = st.x, z = st.z, h = p.psi, lat = null, turn = 0;
    for (let i = 0; i < N; i++) {
      const w = way[i]; w.x = x; w.z = z; w.h = h; w.y = i ? world.heightAt(x, z) : st.y; x -= Math.sin(h) * STEP; z -= Math.cos(h) * STEP;
      const r = world.nearestRoad ? world.nearestRoad(x, z, road) : null; if (!r || r.dist > 14) continue;
      if (lat === null) turn = Math.cos(r.heading - p.psi) < 0 ? Math.PI : 0;             // їдемо назустріч осі дороги
      h = r.heading + turn; const l = turn ? -r.lateral : r.lateral; if (lat === null) lat = THREE.MathUtils.clamp(l, -6, 6); x += Math.cos(h) * (lat - l); z -= Math.sin(h) * (lat - l);
    }
  }
  function spot(d, out) { const f = Math.min(N - 1.001, Math.max(0, d / STEP)), i = Math.floor(f), t = f - i, a = way[i], b = way[i + 1]; out.x = a.x + (b.x - a.x) * t; out.y = a.y + (b.y - a.y) * t; out.z = a.z + (b.z - a.z) * t; out.h = a.h + wrap(b.h - a.h) * t; return out; }
  /** Зібрати нерухомі перешкоди довкола; рухомі авто не заважають – вони проїдуть. */
  function gather(x, z, r) {
    nWalls = 0; const n = world.collidersNear ? world.collidersNear(x, z, r, hits) : 0;
    for (let i = 0; i < n; i++) { const b = hits[i]; if (b.kind !== 'tree' && b.kind !== 'building' && b.kind !== 'barrier') continue; walls[nWalls] = b; base[nWalls++] = world.heightAt(b.x, b.z); }
  }
  /** Чи закритий промінь від камери до точки тягача. Крона – від розміру дерева: вгорі широка, біля землі лише стовбур. */
  function hidden(x0, y0, z0, x1, y1, z1) {
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, l2 = dx * dx + dz * dz || 1;
    for (let i = 0; i < nWalls; i++) {
      const b = walls[i];
      if (b.kind === 'tree') {
        const k = b.hw / 0.3, t = Math.min(1, Math.max(0, ((b.x - x0) * dx + (b.z - z0) * dz) / l2)), h = (y0 + dy * t - base[i]) / k, r = (h > 4 ? 4.6 : h > 2.3 ? 3.3 : 1.4) * k;
        if ((x0 + dx * t - b.x) ** 2 + (z0 + dz * t - b.z) ** 2 < r * r) return true; continue;
      }
      const t = entry(b, x0, z0, x1, z1, b.kind === 'building' ? 0.5 : 0.1); if (t > 0.99) continue;
      const top = b.kind === 'building' ? 9 : b.hl >= 1 && b.hw < 0.3 ? 0.9 : 3.2; if (y0 + dy * t < base[i] + top) return true;
    }
    for (let q = 1; q < 6; q++) { const t = q / 6; if (world.heightAt(x0 + dx * t, z0 + dz * t) > y0 + dy * t) return true; }
    return false;
  }
  /** Стати впритул до дерева чи стіни не можна, навіть якщо тягач видно: пів кадру займе листя. */
  function cramped(x, y, z) {
    for (let i = 0; i < nWalls; i++) { const b = walls[i], d = Math.hypot(b.x - x, b.z - z); if (b.kind === 'tree') { const k = b.hw / 0.3; if (d < (y - base[i] > 2.3 * k ? 5.6 : 2.6) * k) return true; } else if (d < b.r + 2 && entry(b, x, z, x + 0.01, z, b.kind === 'building' ? 2 : 0.9) <= 1) return true; }
    return false;
  }
  const at = { x: 0, y: 0, z: 0, h: 0 }, tail = { x: 0, y: 0, z: 0, h: 0 };
  /** Закрита частка автопоїзда: по дві висоти на тягачі й на напівпричепі. */
  const veil = (x, y, z, a, b) => ((hidden(x, y, z, a.x, a.y + 2.6, a.z) ? 1 : 0) + (hidden(x, y, z, a.x, a.y + 1.1, a.z) ? 1 : 0) + (hidden(x, y, z, b.x, b.y + 2.6, b.z) ? 1 : 0) + (hidden(x, y, z, b.x, b.y + 1.1, b.z) ? 1 : 0)) / 4;
  const ride = (a, y, t, side, out) => { const s = Math.sin(a.h), c = Math.cos(a.h), f = -1.5 + t * 0.9; out.x = a.x - s * f + c * side * 9.5; out.z = a.z - c * f - s * side * 9.5; out.y = Math.max(world.heightAt(out.x, out.z), y - 0.3) + 1.5; return out; };

  /** Ціна точки за весь час показу: 0 – чисто, 1 – тягача не видно зовсім. */
  function price(shot, side, wide, lead, v, out) {
    const M = 7, eye = out;
    if (shot) { spot(lead, at); const c = Math.cos(at.h), s = Math.sin(at.h); eye.x = at.x + c * side * wide; eye.z = at.z - s * side * wide; eye.y = Math.max(world.heightAt(eye.x, eye.z) + (shot === 2 ? 6 : 1.25), at.y + (shot === 2 ? 5 : 1.4)); }
    let sum = 0, tight = false; const len = Math.min(v * 11, shot ? lead + 70 : 1e3, (N - 1) * STEP);
    for (let i = 0; i < M; i++) {
      const d = len * i / (M - 1); spot(d, at); spot(d - 9, tail); if (d < 9) { tail.x = at.x + Math.sin(at.h) * 9; tail.z = at.z + Math.cos(at.h) * 9; tail.y = at.y; }
      if (!shot) ride(at, at.y, v > 0.5 ? d / v : i * 1.8, side, eye);
      if (shot && Math.hypot(eye.x - at.x, eye.z - at.z) < 5) return 2;                     // дорога повернула просто на камеру
      if (!tight && (!shot ? true : i === 0) && cramped(eye.x, eye.y, eye.z)) { if (shot) return 1.5; sum += 0.7; }
      sum += veil(eye.x, eye.y, eye.z, at, tail);
    }
    return sum / M;
  }

  const eye = { x: 0, y: 0, z: 0 }, SIDES = [1, -1], WIDE = [null, [8.5, 7.6, 10], [15, 11.5, 9]], LEAD = [1, 0.72, 1.25, 0.5];
  function pick(p, st) {
    const v = Math.abs(st.speed), lead = 12 + Math.min(40, v * 2.2); let best = 9; foresee(p, st); spot(Math.min(60, lead), at); gather((st.x + at.x) / 2, (st.z + at.z) / 2, 85);
    const want = (cine.shot + 1) % 3;
    for (let q = 0; q < 3 && best > 0.12; q++) {
      const shot = (want + q) % 3, first = shot === 1 ? 1 : -1;
      for (const e of SIDES) for (const wide of shot ? WIDE[shot] : [0]) for (const k of shot ? LEAD : [1]) {
        if (best <= 0.04) break; const c = price(shot, first * e, wide, lead * k, v, eye) + q * 0.02;
        if (c < best - 1e-6) { best = c; cine.next = shot; cine.side = first * e; cine.x = eye.x; cine.y = eye.y; cine.z = eye.z; }
      }
    }
    cine.shot = cine.next; cine.t = 0; cine.check = 0.3; cine.bad = 0;
  }

  function cinema(cam, dt, p, st) {
    cine.t += dt; const dx = st.x - cine.x, dz = st.z - cine.z, far = cine.shot > 0 && dx * dx + dz * dz > 75 * 75;
    if (fresh || far || cine.t > 11 || cine.bad > 1) pick(p, st);
    if (cine.shot === 0) {                                     // проїзд поруч, низько біля коліс
      at.x = st.x; at.y = st.y; at.z = st.z; at.h = p.psi; ride(at, st.y, cine.t, cine.side, pos);
      const s = Math.sin(p.psi), c = Math.cos(p.psi); target.set(st.x + s * 2.5, st.y + 1.7, st.z + c * 2.5); setLens(cam, 46, near0);
    } else {
      pos.set(cine.x, cine.y, cine.z); target.set(st.x + Math.sin(p.psi) * 3, st.y + 1.8, st.z + Math.cos(p.psi) * 3);
      const d = pos.distanceTo(target); setLens(cam, THREE.MathUtils.clamp(2 * Math.atan(6.2 / d) * 57.3, 12, 60), near0);
    }
    // тягач міг звернути не туди, куди вела дорога: якщо його вже не видно, міняємо план
    if ((cine.check -= dt) < 0) {
      cine.check = 0.25; at.x = st.x; at.y = st.y; at.z = st.z; tail.x = st.x + Math.sin(p.psiT) * 9; tail.y = st.y; tail.z = st.z + Math.cos(p.psiT) * 9;
      gather((pos.x + st.x) / 2, (pos.z + st.z) / 2, Math.hypot(pos.x - st.x, pos.z - st.z) / 2 + 10);
      cine.bad = cine.t > 1.5 && veil(pos.x, pos.y, pos.z, at, tail) > 0.5 ? cine.bad + 1 : 0;
    }
    cam.position.copy(pos); cam.up.copy(UP); cam.lookAt(target);
  }

  return {
    get mode() { return CAMERA_MODES[mode]; },
    next() { mode = (mode + 1) % CAMERA_MODES.length; fresh = true; userYaw = userPitch = 0; },
    set(name) { const i = CAMERA_MODES.indexOf(name); if (i >= 0) { mode = i; fresh = true; } },
    /** Озирнутися (миша або правий стік): радіани від прямого погляду. */
    look(y, p) { userYaw = THREE.MathUtils.clamp(y, -2.6, 2.6); userPitch = THREE.MathUtils.clamp(p, -0.7, 0.5); },
    cut() { fresh = true; },
    update(cam, dt, pose, st) {
      if (near0 === null) near0 = cam.near;
      const name = CAMERA_MODES[mode];
      if (name === 'chase') chase(cam, dt, pose, st);
      else if (name === 'cabin') inside(cam, dt, pose, st, EYE, truck.cab, cam.aspect < 1.5 ? 72 : 65, 0.08);
      else if (name === 'hood') inside(cam, dt, pose, st, HOOD, truck.chassis, 58, near0);
      else if (name === 'bumper') bumper(cam, dt, pose, st);
      else if (name === 'front') front(cam, dt, pose, st);
      else cinema(cam, dt, pose, st);
      shake(cam, dt, name); fresh = false;
    },
    /** Удар: (x, z) – напрям у світі від машини до перешкоди, k 0…1 */
    kick(x, z, k) { jolt.vx += x * k * V1; jolt.vz += z * k * V1; jolt.vn += k * V1; jolt.t = 0; jolt.k = k; }
  };
}
