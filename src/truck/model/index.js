// Збирання моделі вантажівки й оновлення рухомих частин.
import * as THREE from 'three';
import { DIM } from '../config.js';
import { Kit, createMaterials, canvasTexture, LAMP } from './kit.js';
import { buildCab, buildChassis } from './tractor.js';
import { buildTrailerBody, buildTrailerRunning } from './trailer.js';
import { createWheels } from './wheels.js';
import { createCargo } from './cargo.js';
import { createCover } from './cover.js';
import { decalTexture } from './decals.js';
import { createCabin } from './cabin.js';
import { buildCowl } from './cowl.js';
import { createHoses } from './hoses.js';
import { createDamage } from './damage.js';
import { createCrack } from './crack.js';

export function buildTruck({ scene, quality, world }) {
  const G = (name, parent) => { const g = new THREE.Group(); g.name = name; parent?.add(g); return g; }, hi = quality.id === 'high';
  const root = G('truck'), tractor = G('tractor', root), chassis = G('chassis', tractor), cab = G('cab', chassis), trailer = G('trailer', root), trailerBody = G('trailerBody', trailer);
  tractor.rotation.order = trailer.rotation.order = 'YXZ';
  const mats = createMaterials(quality), decals = decalTexture(); mats.all.decal = new THREE.MeshStandardMaterial({ map: decals, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const k = new Kit(!hi); buildCab(k, hi); const cabMeshes = k.build(cab, mats.all); buildCowl(k); const cowlMeshes = k.build(cab, mats.all, { cast: [] }); buildChassis(k, hi); const chassisMeshes = k.build(chassis, mats.all, hi ? {} : { cast: ['paint', 'dark'] }); buildTrailerBody(k, hi); const bodyMeshes = k.build(trailerBody, mats.all); buildTrailerRunning(k); k.build(trailer, mats.all, hi ? {} : { cast: [] });
  const wheels = createWheels(mats, quality, root), cargo = createCargo(mats, quality, trailerBody), cover = createCover(mats, quality, trailerBody), lamp = mats.U.lamp.value;

  const hoses = createHoses({ tractor, trailer, material: mats.all.plast });
  const cabin = createCabin({ cab, mats, quality, world, scene });
  const damage = createDamage({ low: quality.id === 'low', groups: [{ part: 0, meshes: cabMeshes }, { part: 0, meshes: cowlMeshes }, { part: 0, meshes: chassisMeshes }, { part: 1, meshes: bodyMeshes }] }), crack = createCrack({ cab, glass: cabin.windscreen, low: quality.id === 'low' }), beam = [1, 1];

  // Джерело стоїть вище за справжні фари (4,4 м замість 0,95): з малої висоти світло ледь ковзає дорогою, і щоб її було видно, доводилося
  // заливати світлом машину попереду. Тепер на дорозі до 60 м світла стільки ж (−13 %, на 80 м −24 %), а на борту машини за 30 м – ушестеро менше.
  // фари: завжди в сцені з нульовою яскравістю вдень, щоб увімкнення не перекомпільовувало матеріали
  const spots = []; for (const m of quality.id === 'low' ? [0] : [-1, 1]) { const s = new THREE.SpotLight(0xfff0d6, 0, 130, 0.42, 1, 0.9); s.position.set(m * 0.95, 4.4, -5.05); s.target.position.set(m * 2.2 + 0.9, -5.6, -31); chassis.add(s, s.target); spots.push(s); }
  // червоний відсвіт габаритів і стопів на дорозі за напівпричепом
  const glowTex = canvasTexture(128, 128, (c, w) => { const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, '#fff'); g.addColorStop(0.35, '#666'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, w, w); }, { repeat: false });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); glow.position.set(0, 0.04, DIM.tr.rear + 1.5); glow.renderOrder = 2; trailer.add(glow);
  let t = 0, envT = 0, tail = 0, brake = 0, over = null;
  return {
    root, tractor, chassis, cab, trailer, trailerBody, mats, cabMeshes, cabin, damage,
    /** Стан пошкоджень (createDents). now – одразу, без розкладання на кадри */
    setKeepsakes: o => cabin.setKeepsakes(o),
    setDamage(d, now) { damage.set(d, now); crack.set(d.glass, d.glassX); for (let i = 0; i < 2; i++) beam[i] = [1, 0.85, 0.4][d.lamp[i]]; },   // розбита фара світить слабше, але дорогу видно завжди
    update(p, sim, st, dt, ctx) {
      t += dt; if (over !== (ctx.camera === 'hood')) { over = !over; for (const m of Object.values(cowlMeshes)) m.visible = over; for (const m of [cabMeshes.glass, crack.mesh]) m.layers.set(over ? 1 : 0); }   // камера над передком: панель видно, скла й тріщини – ні
      hoses.update(); wheels.update(tractor, trailer, p.delta, p.spin, p.spinT);
      cabin.update(p, sim, st, dt, ctx); mats.all.glass.opacity = hi || ctx.camera === 'cabin' ? 0.34 : 0.93;   // на low і medium салон ззовні не малюється – скло темне
      cover.update(dt, ctx.wetness); cargo.show(cover.amount < 1); cargo.update(sim.v, ctx.loosePh);   // під натягнутим тентом вантажу не видно – не малюємо
      if ((envT -= dt) <= 0) { envT = 0.5; mats.environment(scene, ctx.night); }
      mats.U.wet.value = ctx.wetness; mats.U.snow.value = ctx.snow ?? 0; { const g = mats.U.grime, to = ctx.wetness > 0.25 || ctx.snow > 0.3 ? 1 : 0; g.value += (to - g.value) * (1 - Math.exp(-dt / (to ? 90 : 900))); }   // забруднюється за хвилину-дві дощу чи снігу, сохне й обсипається чверть години
      { const m = mats.U.mud.value, rain = ctx.wetness > 0.25 && !(ctx.snow > 0.3); if (rain) m.x += (1 - m.x) * (1 - Math.exp(-dt * Math.min(1, Math.abs(sim.v) / 12) / 75)); else m.x *= Math.exp(-dt / 900); m.y += ((rain ? 1 : 0) - m.y) * (1 - Math.exp(-dt / (rain ? 6 : 170))); }   // болото летить лише на ходу в дощ, сохне за кілька хвилин, обсипається чверть години
      const on = st.lights ? 1 : 0, blink = ctx.blink; tail += ((on ? 1.6 : 0.05) - tail) * Math.min(1, dt * 14); brake += ((sim.braking ? 6 : 0.04) - brake) * Math.min(1, dt * 26);
      lamp[LAMP.drl] = on ? 3.5 : 1.8; lamp[LAMP.head] = on ? 9 : 0.15; lamp[LAMP.tail] = tail; lamp[LAMP.brake] = brake; lamp[LAMP.left] = blink & 1 ? 5 : 0.05; lamp[LAMP.right] = blink & 2 ? 5 : 0.05; lamp[LAMP.reverse] = sim.dir < 0 ? 4 : 0.05; lamp[LAMP.marker] = on ? 2.4 : 0.15;
      const g = ctx.night ? tail * 0.006 + brake * 0.011 : 0; glow.visible = g > 0.003; glow.material.color.setRGB(g, g * 0.07, g * 0.03);
      crack.step(); damage.step(dt); for (let i = 0; i < spots.length; i++) spots[i].intensity = on ? (ctx.night ? 56 : 8) * (spots.length > 1 ? beam[i] : 0.9 * (beam[0] + beam[1])) : 0;
    },
    setCargo(c) { cargo.set(c); }, setCover(on) { cover.set(on); }, setLoose(on) { cargo.setLoose(on); },
    dispose() { damage.dispose(); crack.dispose(); cargo.dispose(); cover.dispose(); cabin.dispose(); hoses.dispose(); wheels.dispose(); root.traverse(o => { o.geometry?.dispose?.(); }); mats.dispose(); decals.dispose(); glowTex.dispose(); glow.material.dispose(); }
  };
}
