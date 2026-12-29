// Каркас будь-якого цеху: ходьба, камера, миша, покажчик наступної станції, вхід на станцію й вихід. Що саме роблять на станціях, каркас не знає.
import * as THREE from 'three';
import { UI } from './texts.js';
import { L, fill } from './i18n.js';

export const NONE = { throttle: 0, brake: 0, steer: 0, handbrake: false, run: false, pressed: new Set() };
const PANEL_W = 398;
/**
 * o: { renderer, uiRoot, scene, camera, worker, audio, ui, stations, bounds:{hw,z0,z1}, gate:{x,z}, walls:[{x,z,hx,hz}] – нерухомі перешкоди,
 *      path(state, station) → точки шляху, target() → op наступної станції, finished() → чи все зроблено, atExit(), foreign(op) – розповісти про чужу станцію,
 *      inRoute(op) → чи є станція в маршруті, name(op) → її назва,
 *      cone:[висота конуса] }
 * station.walls – що стоїть біля станції окремо (робот біля преса)
 * Станція з ознакою absent – порожнє місце: крізь нього ходять, його не клацають і про нього не розповідають
 */
export function createShell(o) {
  const { renderer, uiRoot, scene, camera, worker, audio, ui, stations, bounds, gate, walls = [] } = o, find = op => stations.find(s => s.op === op), canvas = renderer.domElement;
  let active = null, near = null, on = false, t = 0, trip = null, shake = 0, stepPhase = 0, fov = 50, yaw = 0, pitch = 0.12, userYaw = 0, snap = true, ox = 0, oy = 0;
  const look = new THREE.Vector3(0, 1.3, 0), wantP = new THREE.Vector3(), wantL = new THREE.Vector3(), paused = () => ui.docOpen || ui.reviewOpen;

  // ---------- покажчик наступної станції ----------
  const mark = new THREE.Group(), mm = new THREE.MeshBasicMaterial({ color: 0xf0b90b, transparent: true, opacity: 0.95, fog: false }), cone = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.3, 4), mm), ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.5, 40), mm); cone.rotation.x = Math.PI; ring.rotation.x = -Math.PI / 2; ring.position.y = 0.012; mark.add(cone, ring); scene.add(mark);
  const chev = new THREE.Shape(); [[-0.17, 0], [0, 0.15], [0.17, 0], [0.17, 0.09], [0, 0.24], [-0.17, 0.09]].forEach(([x, y], i) => (i ? chev.lineTo(x, y) : chev.moveTo(x, y))); const cg = new THREE.ShapeGeometry(chev); cg.rotateX(-Math.PI / 2); const path = new THREE.InstancedMesh(cg, mm, 14); path.frustumCulled = false; scene.add(path); const O = new THREE.Object3D();

  const spot = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.22, 28), mm); spot.rotation.x = -Math.PI / 2; spot.visible = false; scene.add(spot);        // куди йде технолог після клацання

  // тінь біля станції кидає лише вона сама: решта цеху тоді поза кадром або в розмитті, а виклики коштують
  const castOnly = s => { for (const q of stations) q.group.traverse(m => { if (m.isMesh) { m.userData.cs ??= m.castShadow; m.castShadow = m.userData.cs && (s ? q === s || !!s.castAll : !m.userData.small); } }); };
  // дрібні деталі далеких станцій (до 25 см) на відстані понад 6,5 м не малюємо: шари не чіпають visible, яким керують самі станції
  const small = stations.map(s => { const list = [], b = new THREE.Sphere(); s.group.traverse(m => { if (m.isMesh && !m.isInstancedMesh && m.frustumCulled && m.geometry.attributes.position) { m.geometry.computeBoundingSphere(); b.copy(m.geometry.boundingSphere).applyMatrix4(m.matrixWorld); if (b.radius < 0.26) { list.push(m); m.userData.small = true; } } }); return { s, o: list, on: true }; });
  castOnly(null);
  const lod = () => { const w = worker.state; for (const k of small) { const v = active === k.s || Math.hypot(k.s.stand.x - w.x, k.s.stand.z - w.z) < 6.5; if (v !== k.on) { k.on = v; for (const m of k.o) m.layers.mask = v ? 1 : 0; } } };

  // ---------- станції ----------
  const ordered = () => { const q = o.target() && find(o.target()); return q ? [q, ...stations.filter(s => s !== q && !s.absent)] : stations.filter(s => !s.absent); };      // дві станції на одному місці: потрібна зараз – перша
  const boxes = skip => [...stations.filter(s => s.op !== skip && s.collider && !s.absent).map(s => s.collider), ...stations.flatMap(s => s.walls ?? []), ...walls];
  function go(op) { const s = find(op); if (s) trip = { op, pts: o.path(worker.state, s), stuck: 0 }; }
  /** Іти до точки підлоги: прямо, якщо шлях вільний, інакше проходом. exit – після приходу вийти з цеху */
  function walkTo(x, z, exit = false) {
    const w = worker.state, B = boxes(); x = Math.max(-bounds.hw + 1.5, Math.min(bounds.hw - 1.5, x)); z = Math.max(bounds.z0 + 1.5, Math.min(bounds.z1 - 1.1, z));
    for (let n = 0; n < 6; n++) for (const c of B) { const px = c.hx + 0.42 - Math.abs(x - c.x), pz = c.hz + 0.42 - Math.abs(z - c.z); if (px > 0 && pz > 0) { if (px < pz) x += Math.sign(x - c.x || 1) * px; else z += Math.sign(z - c.z || 1) * pz; } }
    const d = Math.hypot(x - w.x, z - w.z), n = Math.ceil(d / 0.2); let free = true; for (let i = 1; i <= n && free; i++) { const a = w.x + (x - w.x) * i / n, b = w.z + (z - w.z) * i / n; free = !B.some(c => Math.abs(a - c.x) < c.hx + 0.3 && Math.abs(b - c.z) < c.hz + 0.3); }
    trip = { exit, spot: [x, z], stuck: 0, pts: free ? [{ x, z }] : o.path(w, { side: Math.sign(x) || 1, stand: { x, z } }) };
  }
  function openStation(s) { if (s.op !== o.target()) { o.foreign(s.op); return; } active = s; castOnly(s); trip = null; userYaw = 0; worker.place(s.stand.x, s.stand.z, s.stand.heading); ui.walkHud(false); s.open(); if (!s.ownFocus && !ui.root.contains(document.activeElement?.closest?.('.pl-panel'))) ui.root.querySelector('.pl-panel input, .pl-panel .pl-btn.main')?.focus({ preventScroll: true }); }
  function leaveStation(force) { if (!active) return; if (!force && active.busy()) return; const s = active; active = null; s.close(); castOnly(null); ui.closePanel(); ui.walkHud(true); yaw = worker.state.heading; userYaw = 0; }
  const atGate = () => Math.hypot(worker.state.x - gate.x, worker.state.z - gate.z) < 1.6;
  function action() {
    if (paused()) return ui.pressMain(); if (active) return active.ownKeys ? 0 : ui.pressMain();
    acts().list.find(a => a.main)?.fn();
  }
  /** Що можна зробити просто зараз: кнопки внизу екрана. Головну натискає й клавіша E */
  function acts() {
    if (paused()) return { list: [], say: '' }; const tg = o.target(), other = near && near.op !== tg, info = other ? [{ text: L(UI.about), fn: () => near && o.foreign(near.op) }] : [];
    if (o.finished()) return { list: [{ text: L(UI.exit), fn: o.atExit, main: true }], say: '' };
    if (near && !other) return { list: [{ text: L(UI.use), fn: () => near && openStation(near), main: true }], say: '' };
    if (trip) return { list: [{ text: L(UI.stop), fn: () => { trip = null; } }], say: '' };
    return { list: [...info, ...(tg ? [{ text: L(fill(UI.goThere, { s: L(o.name(tg)) })), fn: () => go(o.target()), main: true }] : [])], say: other ? L(o.inRoute?.(near.op) === false ? UI.notInRoute : UI.notNow) : '' };
  }
  /** Кнопка «Вийти з цеху» */
  function exit() { if (on && !paused() && !active?.busy()) { trip = null; o.atExit(); } }
  function escape() { if (ui.docOpen) { ui.closeDoc(); return true; } if (ui.reviewOpen) return !!active; if (active) { if (!active.busy()) leaveStation(); return true; } return false; }

  // ---------- рух ----------
  const norm = a => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
  function walk(dt, input) {
    const w = worker.state, f = input.throttle - input.brake, r = input.steer; let dx = 0, dz = 0, v = 0; const free = !paused();
    if (free && Math.hypot(f, r) > 0.1) { trip = null; const h = yaw + userYaw; dx = -Math.sin(h) * f + Math.cos(h) * r; dz = -Math.cos(h) * f - Math.sin(h) * r; v = input.run ? 4 : 2.3; }
    else if (trip && free) { const p = trip.pts[0]; dx = p.x - w.x; dz = p.z - w.z; const d = Math.hypot(dx, dz); v = 3.6; if (d < 0.22) { trip.pts.shift(); if (!trip.pts.length) { const q = trip, s = q.op && find(q.op); trip = null; if (q.exit) o.atExit(); else if (s?.op === o.target()) openStation(s); return 0; } } }
    if (v) {
      const d = Math.hypot(dx, dz) || 1, h = Math.atan2(-dx, -dz); w.heading += norm(h - w.heading) * (1 - Math.exp(-11 * dt)); let nx = w.x + dx / d * v * dt, nz = w.z + dz / d * v * dt;
      const last = trip?.pts.length === 1 && trip.op, push = c => { const px = c.hx + 0.3 - Math.abs(nx - c.x), pz = c.hz + 0.3 - Math.abs(nz - c.z); if (px > 0 && pz > 0) { if (px < pz) nx += Math.sign(nx - c.x) * px; else nz += Math.sign(nz - c.z) * pz; } };
      for (const s of stations) if (s.op !== last && s.collider && !s.absent) push(s.collider); for (const s of stations) s.walls?.forEach(push); walls.forEach(push);
      const px = w.x, pz = w.z; w.x = Math.max(-bounds.hw + 1.4, Math.min(bounds.hw - 1.4, nx)); w.z = Math.max(bounds.z0 + 1.4, Math.min(bounds.z1 - 1, nz)); if (!trip) userYaw *= Math.exp(-0.6 * dt); yaw += norm(w.heading - yaw) * (1 - Math.exp(-(trip ? 2.6 : Math.abs(r) > 0.1 && f >= 0 ? 1.5 : 0) * dt));
      if (trip) { trip.stuck = Math.hypot(w.x - px, w.z - pz) < v * dt * 0.25 ? trip.stuck + dt : 0; if (trip.stuck > 0.7) trip = null; }        // уперся в обладнання: далі не штовхаємо
    }
    return v;
  }

  // ---------- миша: огляд, клік по обладнанню, підлозі й воротах ----------
  const ray = new THREE.Raycaster(), box3 = new THREE.Box3(), P2 = new THREE.Vector2(), hit = new THREE.Vector3(); let drag = null, hover = null, hoverT = 0;
  const own = e => on && (e.target === canvas || e.target === ui.root || e.target === uiRoot);
  const pd = e => { if (own(e)) drag = { x: e.clientX, y: e.clientY, m: 0 }; };
  const pm = e => { if (!drag) { hover = own(e) ? e : null; return; } hover = null; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.m += Math.abs(dx) + Math.abs(dy); if (!active) { userYaw -= dx * 0.005; pitch = Math.max(-0.1, Math.min(0.7, pitch + dy * 0.003)); } };
  const pu = e => { const d = drag; drag = null; if (!d || d.m > 6 || !own(e) || active || paused()) return; const p = pick(e); if (!p) return; if (p.s) go(p.s.op); else if (p.gate) walkTo(gate.x, gate.z, true); else walkTo(p.x, p.z); };
  /** Що під мишею: станція { s }, ворота { gate } або точка підлоги { x, z } */
  function pick(e) {
    const r = canvas.getBoundingClientRect(); ray.setFromCamera(P2.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera); const R = ray.ray, C = camera.position; let best = null, bd = 1e9;
    const test = (c, h, q) => { box3.min.set(c.x - c.hx, 0, c.z - c.hz); box3.max.set(c.x + c.hx, h, c.z + c.hz); if (R.intersectBox(box3, hit)) { const l = hit.distanceTo(C); if (l < bd) { bd = l; best = q; } } };
    for (const s of ordered()) { const c = s.click ?? s.collider; test(c, c.h ?? 3, { s }); } test({ x: gate.x, z: bounds.z1 - 0.1, hx: 2.1, hz: 0.25 }, 3.6, { gate: true });
    if (R.direction.y < -0.02) { const l = -R.origin.y / R.direction.y; if (l < bd && l < 40) best = { x: R.origin.x + R.direction.x * l, z: R.origin.z + R.direction.z * l }; } return best;
  }
  function hoverUpdate(dt) {
    hoverT += dt; if (hoverT < 0.08) return; hoverT = 0; const p = hover && on && !active && !paused() ? pick(hover) : null, cur = p ? 'pointer' : ''; if (canvas.style.cursor !== cur) canvas.style.cursor = ui.root.style.cursor = uiRoot.style.cursor = cur;
    const r = hover && canvas.getBoundingClientRect(); ui.tip(p?.s ? L(o.name(p.s.op)) : p?.gate ? L(UI.exit) : '', hover ? hover.clientX - r.left : 0, hover ? hover.clientY - r.top : 0);
  }
  addEventListener('pointerdown', pd); addEventListener('pointermove', pm); addEventListener('pointerup', pu);

  function cameraUpdate(dt) {
    const w = worker.state, W = canvas.clientWidth || 1, H = canvas.clientHeight || 1; let wf = 50, k = 5;
    if (active) { wantP.copy(active.cam.pos); wantL.copy(active.cam.at); wf = active.cam.fov * (W / H < 1.5 ? 1.18 : 1); k = active.cam.k ?? 4.2; }
    else { const h = yaw + userYaw, d = 3.3, c = Math.cos(pitch); wantL.set(w.x - Math.sin(h) * 0.9, 1.42, w.z - Math.cos(h) * 0.9); wantP.set(w.x + Math.sin(h) * d * c, 1.75 + Math.sin(pitch) * d, w.z + Math.cos(h) * d * c); wantP.x = Math.max(-bounds.hw + 0.5, Math.min(bounds.hw - 0.5, wantP.x)); wantP.z = Math.max(bounds.z0 + 0.5, Math.min(bounds.z1 - 0.5, wantP.z)); k = 7; }
    const e = snap ? 1 : 1 - Math.exp(-k * dt); snap = false; camera.position.lerp(wantP, e); look.lerp(wantL, e); fov += (wf - fov) * e; if (shake > 1e-4) { shake *= Math.exp(-9 * dt); camera.position.y += Math.sin(t * 91) * shake; camera.position.x += Math.sin(t * 73) * shake * 0.5; }
    camera.lookAt(look); camera.fov = fov; const wide = W > 900, side = active?.aside && ui.reviewOpen && W > 1200, tx = side ? -85 : ui.panelOpen && wide ? PANEL_W / 2 : 0, ty = ui.reviewOpen && active && !side ? H * 0.17 : 0, q = 1 - Math.exp(-5 * dt); ox += (tx - ox) * q; oy += (ty - oy) * q; camera.setViewOffset(W, H, ox, oy, W, H);
  }

  return {
    find, go, walkTo, acts, openStation, leaveStation, action, exit, escape, paused, look, castOnly,
    get active() { return active; }, get near() { return near; }, get on() { return on; }, get fov() { return fov; }, get atGate() { return atGate(); },
    get viewH() { return 2 * camera.position.distanceTo(look) * Math.tan(fov * Math.PI / 360); }, get height() { return canvas.clientHeight || 720; },
    shake: a => { shake = Math.max(shake, a); }, stopTrip() { trip = null; },
    start() { on = true; ui.show(true); ui.walkHud(true); worker.place(gate.x, gate.in ?? bounds.z1 - 4.2, 0); yaw = userYaw = 0; pitch = 0.12; snap = true; trip = null; audio.enter(); },
    stop() { if (active) { const s = active; active = null; s.close(); castOnly(null); } ui.closeDoc(true); ui.closePanel(); ui.show(false); on = false; hover = null; trip = null; canvas.style.cursor = uiRoot.style.cursor = ''; audio.leave(); },
    /** Початок кадру: клавіші й ходьба. Повертає швидкість ходи або null, якщо цех під час обробки клавіш закрився */
    begin(dt, input) {
      t += dt; const press = input.pressed ?? NONE.pressed; if (press.has('action')) { press.delete('action'); if (!ui.keyClick) action(); } if (press.has('menu') && escape()) press.delete('menu');
      if (!on) return null; return active ? 0 : walk(dt, input);
    },
    step(v) { if (v) { const n = Math.floor(worker.state.phase / Math.PI); if (n !== stepPhase) { stepPhase = n; audio.step(v > 3); } } },
    stationsUpdate(dt, input) { for (const s of stations) s.update(dt, t, active === s ? input : NONE); },
    camera: cameraUpdate, lod, time: () => t,
    /** Найближча станція й покажчик шляху до наступної */
    guide() {
      near = null; const w = worker.state; if (!active) for (const s of ordered()) if (Math.hypot(s.stand.x - w.x, s.stand.z - w.z) < (s.reach ?? 1.35) && (!near || Math.hypot(s.stand.x - w.x, s.stand.z - w.z) < Math.hypot(near.stand.x - w.x, near.stand.z - w.z))) near = s;
      const tg = o.target(), s = tg && find(tg); mark.visible = path.visible = !active && !paused() && (!!s || o.finished());
      if (mark.visible) {
        const gx = s ? s.stand.x : gate.x, gz = s ? s.stand.z : gate.z; mark.position.set(gx, 0, gz); cone.position.y = 2.25 + 0.08 * Math.sin(t * 3.2); cone.rotation.y = t; ring.scale.setScalar(1 + 0.06 * Math.sin(t * 3.2));
        const dx = gx - w.x, dz = gz - w.z, d = Math.hypot(dx, dz), n = Math.min(14, Math.floor(Math.max(0, d - 1.4) / 0.8)), h = Math.atan2(-dx, -dz), off = (t * 0.9) % 0.8; for (let i = 0; i < n; i++) { const q = 0.9 + i * 0.8 + off; O.position.set(w.x + dx / d * q, 0.011, w.z + dz / d * q); O.rotation.set(0, h, 0); O.updateMatrix(); path.setMatrixAt(i, O.matrix); } path.count = n; path.instanceMatrix.needsUpdate = true;
      }
      spot.visible = !active && !!trip?.spot; if (spot.visible) spot.position.set(trip.spot[0], 0.013, trip.spot[1]); hoverUpdate(1 / 60); if (!active) { const a = acts(); ui.setActs(a.list, a.say); }
      return tg;
    },
    dispose() { removeEventListener('pointerdown', pd); removeEventListener('pointermove', pm); removeEventListener('pointerup', pu); mm.dispose(); cg.dispose(); path.dispose(); cone.geometry.dispose(); ring.geometry.dispose(); spot.geometry.dispose(); scene.remove(mark, path, spot); }
  };
}
