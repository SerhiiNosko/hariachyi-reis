// Вантажівка: фізика + модель + камери + звук за контрактом docs/ARCHITECTURE.md.
import * as THREE from 'three';
import { createBus } from '../core/events.js';
import { DIM, TRACTOR_BOX, MASS } from './config.js';
import { createSim, placeSim, stepSim, struck, tractorBox, trailerBox, totalMass, toggleCruise, setUpgrades, STEP, POSE } from './physics.js';
import { createCameras } from './cameras.js';
import { buildTruck } from './model/index.js';
import { createAudio } from './audio.js';
import { createSignal } from './signal.js';
import { createSway } from './sway.js';
import { createHoles, stressOf } from './holes.js';
import { createDents } from './dents.js';
import { createFx } from './fx.js';

const NONE = { throttle: 0, brake: 0, steer: 0, handbrake: false, run: false, pressed: new Set() };
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export function createTruck({ scene, world, quality, audioCtx = null }) {
  const bus = createBus(), sim = createSim(), pose = {}, colliders = [];
  const env = { heightAt: (x, z) => world.heightAt(x, z), surfaceAt: (x, z) => world.surfaceAt(x, z), trackAt: (x, z) => world.trackAt?.(x, z) ?? 0, wetness: 0, snow: 0, colliders, nColliders: 0 };
  const model = buildTruck({ scene, quality, world }), object3D = model.root; object3D.rotation.order = 'YXZ'; scene.add(object3D);
  const state = { x: 0, z: 0, y: 0, heading: 0, speed: 0, trailerHeading: 0, rpm: 0, gear: 1, fuel: 1, damage: 0, cargoStress: 0, dents: [], lights: false, offroad: false, massKg: totalMass(sim), cruiseKmh: 0, brakeTemp: 20, pitch: 0, holeHit: null };   // holeHit: { k, t } – останній відчутний удар тягача в ямі: сила 0…1 і час вантажівки, с; новий удар – новий t
  const box = {}, tbox = {}, evt = { impulse: 0, kind: '', target: null, speed: 0, part: 0, x: 0, z: 0, nx: 0, nz: 0, half: 0, local: { x: 0, z: 0, dx: 0, dz: 0 } };
  const cameras = createCameras({ truck: model, world }), wind = createSway(), holes = createHoles(world.network), wheelsAt = {};
  const audio = createAudio(audioCtx);
  const dents = createDents(), fx = createFx({ scene, world, quality }), CALM = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches, at = new THREE.Vector3();
  let acc = 0, time = 0, loose = false; const signal = createSignal();
  const ctx = { night: false, wetness: 0, snow: 0, blink: 0, time: 0, camera: 'chase', lang: 'uk', hours: NaN, loose: false, loosePh: 0 };

  function publish(alpha) {
    for (let i = 0; i < POSE.length; i++) { const k = POSE[i], a = sim.prev[k]; pose[k] = a + (sim[k] - a) * alpha; }
    const c = TRACTOR_BOX.c, sn = Math.sin(pose.psi), cs = Math.cos(pose.psi);
    state.x = pose.rx - sn * c; state.z = pose.rz - cs * c; state.y = pose.y; state.heading = wrap(pose.psi); state.trailerHeading = wrap(pose.psiT);
    state.speed = sim.v; state.rpm = sim.rpm; state.gear = sim.dir < 0 ? -1 : Math.abs(sim.v) < 0.05 && sim.load < 0.03 ? 0 : sim.gear;
    state.fuel = sim.fuel; state.damage = sim.damage; state.cargoStress = sim.stress; state.offroad = sim.offroad; state.massKg = totalMass(sim); state.cruiseKmh = Math.round(sim.cruise * 3.6); state.brakeTemp = sim.brakeT; state.pitch = pose.pitch;
    object3D.position.set(state.x, pose.y, state.z); object3D.rotation.y = pose.psi;
    model.tractor.position.set(0, 0, c); model.tractor.rotation.set(pose.pitch, 0, pose.roll);
    model.chassis.position.y = pose.heave * 0.5 + wind.heave; model.chassis.rotation.set(pose.dive + wind.pitch, 0, pose.lean + wind.chassis);
    // кабіна гойдається навколо передніх опор, а не навколо землі
    const py = 1.1, pz = -DIM.wheelbase, a = pose.cabPitch, r = pose.cabRoll + wind.cab;
    model.cab.rotation.set(a, 0, r); model.cab.position.set(Math.sin(r) * py, pose.heave + wind.cabHeave + py * (1 - Math.cos(a)) + pz * Math.sin(a), -py * Math.sin(a) + pz * (1 - Math.cos(a)));
    // дрож холостого ходу: на місці помітна, з ходом зникає
    const idle = Math.max(0, 1 - Math.abs(sim.v) / 6) * (sim.rpm < 700 ? 1 : 0.55); model.cab.position.y += Math.sin(time * 58) * 0.0011 * idle; model.cab.rotation.z += Math.sin(time * 47 + 1) * 0.0005 * idle;
    model.trailer.position.set(0, pose.yT + Math.sin(pose.pitchT) * DIM.tr.axle - pose.y, c - DIM.hitch);
    model.trailer.rotation.set(pose.pitchT, pose.psiT - pose.psi, pose.rollT);
    model.trailerBody.rotation.set(0, 0, pose.leanT + wind.trailer); model.trailerBody.position.y = wind.trailerHeave;
  }

  const FELT = 0.4;   // слабший удар у кабіні майже непомітний
  /** Ями: поштовх підвіски й звук (зменшений рух у системі – поштовх у 2,5 раза слабший); вище 40 км/год – трохи напруги у вантажі. Рух машини не змінюється. */
  function bumps() {
    const w = wheelsAt; w.rx = sim.rx; w.rz = sim.rz; w.psi = sim.psi; w.psiT = sim.psiT; w.hx = sim.rx - Math.sin(sim.psi) * DIM.hitch; w.hz = sim.rz - Math.cos(sim.psi) * DIM.hitch;
    for (const h of holes.step(w, sim.v)) { wind.bump(h.part, h.side, CALM ? h.k * 0.4 : h.k); if (h.part !== 'trailer' && h.k >= FELT) state.holeHit = { k: h.k, t: time }; audio.bump(h.k, h.part, sim.cargoKg > 0, ctx.cargo); if (sim.cargoKg > 0) sim.stress = Math.min(1, sim.stress + stressOf(h.k, sim.v)); }
  }

  /** Точка тягача чи причепа у світі. */
  const world3 = (part, x, y, z) => (part ? model.trailer : model.tractor).localToWorld(at.set(x, y, z));
  /** Удар: вм'ятина, зламані деталі, уламки, звук і поштовх. Швидкості та ціну ремонту рахує фізика, тут лише вигляд. */
  function impact(e) {
    evt.impulse = e.impulse; evt.kind = e.kind; evt.target = e.target; evt.speed = e.vn; evt.part = e.part; evt.x = e.x; evt.z = e.z; evt.nx = e.nx; evt.nz = e.nz; evt.half = e.half; Object.assign(evt.local, e.local);
    const r = dents.hit(evt), k = Math.min(1, e.vn / 12), l = e.local; if (r.changed) { state.dents = dents.toArray(); model.setDamage(dents); }
    audio.impact(e.vn, e.kind, r); if (!CALM) { cameras.kick(-e.nx, -e.nz, 0.15 + 0.85 * k); if (!e.part) wind.hit(l.dx, l.dz, k); }
    const vx = -e.nx * e.vn * 0.45, vz = -e.nz * e.vn * 0.45, y = e.part ? 1.1 : 0.8; object3D.updateMatrixWorld();
    if (r.level > 1) { world3(e.part, l.x, y, l.z); fx.dust(at.x, at.y - 0.4, at.z, k); fx.burst(e.kind === 'car' ? 'plastic' : 'paint', r.level === 3 ? 8 : 4, at.x, at.y, at.z, vx, vz); }
    for (const b of r.broke) {
      if (b === 'lampL' || b === 'lampR') { const i = b === 'lampR' ? 1 : 0; world3(0, i ? 1.0 : -1.0, 0.85, -5.0); fx.burst('glass', dents.lamp[i] === 2 ? 16 : 6, at.x, at.y, at.z, vx, vz, 1.2); if (dents.lamp[i] === 2) fx.burst('amber', 3, at.x, at.y, at.z, vx, vz, 1.2); }
      else if (b === 'bumper') { world3(0, dents.hang * 0.8, 0.6, -5.0); fx.burst('plastic', 12, at.x, at.y, at.z, vx, vz); }
    }
    bus.emit('impact', evt);
  }

  const truck = {
    object3D, state,
    reset({ x, z, heading }) { placeSim(sim, x, z, heading, env); acc = 0; wind.clear(); holes.clear(); publish(1); cameras.cut(); },
    update(dt, input) {
      const inp = input ?? NONE;
      if (inp.pressed?.has('lights')) state.lights = !state.lights;
      if (inp.pressed?.has('cruise')) toggleCruise(sim);
      if (inp.pressed?.has('horn')) audio.horn();
      if (inp.pressed?.has('indLeft')) signal.toggle(-1); if (inp.pressed?.has('indRight')) signal.toggle(1);
      env.wetness = world.wetness ?? 0; env.snow = ctx.snow = world.snow ?? 0; time += dt; ctx.time = time; ctx.wetness = env.wetness; ctx.camera = cameras.mode; ctx.hours = world.hours ?? NaN; ctx.night = !!world.isNight?.(); ctx.blink = signal.step(dt);
      env.nColliders = world.collidersNear ? world.collidersNear(sim.rx + Math.sin(sim.psiT) * 3, sim.rz + Math.cos(sim.psiT) * 3, 14, colliders) : 0;
      acc = Math.min(acc + dt, 0.1); sim.nEvents = 0;
      while (acc >= STEP) { stepSim(sim, inp, env); acc -= STEP; }
      if (holes.count) bumps(); wind.step(dt); publish(acc / STEP);
      // послаблений ремінь: одна фаза на помах і стук, частішає зі швидкістю, на місці мовчить
      const v = Math.abs(sim.v); ctx.loose = loose && sim.cargoKg > 0; if (ctx.loose && v > 0.5) ctx.loosePh += dt * (1.2 + 0.17 * v);
      model.update(pose, sim, state, dt, ctx); audio.update(dt, sim, state, ctx);
      for (let i = 0; i < sim.nEvents; i++) impact(sim.events[i]);
      if (dents.steam) { world3(0, dents.list.find(q => !q.p && q.d > 0.14)?.x * 0.5 || 0, 1.18, -5.0); fx.steam(dt, at.x, at.y, at.z, -Math.sin(sim.psi) * sim.v, -Math.cos(sim.psi) * sim.v, cameras.mode === 'cabin' || cameras.mode === 'hood'); } fx.update(dt);
    },
    setCargo(cargo) { sim.cargoKg = cargo ? Math.min(MASS.maxCargo, Math.max(0, cargo.massKg || 0)) : 0; sim.stress = 0; model.setCargo(cargo); ctx.cargo = cargo?.kind ?? null; state.massKg = totalMass(sim); state.cargoStress = 0; },
    nextCamera() { cameras.next(); }, updateCamera(camera, dt) { cameras.update(camera, dt, pose, state); fx.look(camera); },
    box() { tractorBox(sim, box); return box; }, trailerBox() { return trailerBox(sim, tbox); },
    on: bus.on,
    // --- понад контракт
    get cameraMode() { return cameras.mode; }, setCamera: name => cameras.set(name), look: (y, p) => cameras.look(y, p),
    refuel(f = 1) { sim.fuel = Math.max(0, Math.min(1, f)); }, repair() { sim.damage = 0; dents.clear(); state.dents = []; model.setDamage(dents, true); fx.clear(); },
    /** Повернути пошкодження зі збереженої гри: a – колишній state.dents. На ціну ремонту не впливає. */
    /** Речі із сюжету в кабіні: { mug, cord, drawing } – true/false; чого немає в об'єкті, те лишається як було */
    setKeepsakes(o) { model.setKeepsakes(o); },
    setDents(a, k = sim.damage) { sim.damage = state.damage = k; dents.fromArray(a); state.dents = dents.toArray(); model.setDamage(dents, true); },
    setUpgrades(o) { setUpgrades(sim, o); },
    /** Відгук на удари, які знайшов потік: knocks – traffic.sim.knocks цього кадру. Викликати після traffic.update */
    struck(knocks) { sim.nEvents = 0; for (const k of knocks) if (k.by === 'player') struck(sim, k); for (let i = 0; i < sim.nEvents; i++) impact(sim.events[i]); sim.nEvents = 0; state.speed = sim.v; state.damage = sim.damage; state.cruiseKmh = Math.round(sim.cruise * 3.6); },
    /** Поштовх повітря від зустрічної фури: side +1 – кузов хитне праворуч, −1 – ліворуч; k 0…1. Лише вигляд, траєкторія не змінюється. */
    push(side, k = 1) { wind.push(side, k); },
    /** Тент над вантажем і послаблений ремінь. Обидва не залежать від порядку виклику setCargo. */
    setCover(on) { model.setCover(!!on); }, setLoose(on) { if (loose !== !!on) { loose = !!on; ctx.loosePh = 0; } model.setLoose(loose); },
    /** Поворотник: −1 ліворуч, 0 вимкнути, 1 праворуч. */
    setSignal(d) { signal.set(d); },
    /** Чутливість керма: 0,7 м'яке, 1 звичайне, 1,35 різке. Граничний кут і зчеплення не змінюються. */
    setSteering(k) { sim.steerK = Number.isFinite(k) ? Math.max(0.5, Math.min(1.5, k)) : 1; },
    setOptions(o) { if ('reverseAssist' in o) sim.assist = !!o.reverseAssist; },
    setDestination(id) { model.cabin.nav.set(id ?? null); }, setLang(l) { ctx.lang = l; }, setVolume(v) { audio.setVolume(Math.max(0, Math.min(1, v))); },
    dispose() { scene.remove(object3D); fx.dispose(); model.dispose(); audio.dispose(); }
  };
  truck.reset({ x: 0, z: 0, heading: 0 });
  return truck;
}
