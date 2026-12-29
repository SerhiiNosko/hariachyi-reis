// Світ «Гарячого рейсу»: контракт – docs/ARCHITECTURE.md, розділ world.
import * as THREE from 'three';
import { createLayout } from './layout.js';
import { addTrunks, createColliders } from './colliders.js';
import { buildRoadGeometries, buildYardGeometry } from './roadMesh.js';
import { LOD, buildTerrainChunks } from './terrainMesh.js';
import { makeNoise, makeRelief, makeStones, roadMaterial, terrainMaterial, yardMaterial } from './ground.js';
import { createSky } from './sky.js';
import { U } from './shared.js';
import { createTracks } from './tracks.js';
import { fogPlaces } from './fogplaces.js';
import { THICK, TOP } from './veil.js';
import { createWeather } from './weather.js';
import { clamp, lerp } from './noise.js';
import { createWater } from './water.js';
import { plantCrops, plantTrees } from './plants.js';
import { createCrops, createGrass } from './grass.js';
import { createLandmarks, paintedMaterial } from './landmarks.js';
import { furnishTrolley } from './trolley.js';
import { createLabels, temperature } from './labels.js';
import { furnishHalushka } from './halushka.js';
import { createWayside, placeWayside } from './wayside.js';
import { createTrees } from './trees.js';
import { fallPose, Props } from './props.js';
import { createWinter } from './winter.js';
import { propsMaterial } from './surfaces.js';
import { SignMesh, createSignAtlas } from './signs.js';
import { buildRoadside } from './roadside.js';
import { furnishVerge } from './verge.js';
import { flagsMesh, placeFlags } from './flags.js';
import { createStory } from './story.js';
import { FACES, createWorks, situationPlaces } from './works.js';
import { createBump } from './bump.js';
import { createFair } from './fair.js';
import { createCity } from './city.js';
import { createKnock } from './knock.js';
import { createStage } from './stage.js';
import { facadeMaterial } from './facade.js';
import { buildSettlements } from './settlement.js';
import { buildSites } from './sites.js';
import { buildPlazaGeometry, flagMesh, furnishSquare, plazaMaterial } from './square.js';
import { buildCampusGeometry, campusMaterial, furnishCampus } from './campus.js';
import { Decals, Wires, glowMesh, lampMap, lightHeads, markerMesh, rainMesh, smokeMesh } from './effects.js';

/** Стоп-лінії світлофорів і переходи: [пікет у мітках полотна, напрямок]. Перед ними на асфальті сліди гальмування */
const brakeLines = ({ controls, L }) => { const m = Math.round(L / 12) * 12 / L; return controls.filter(c => c.kind !== 'junction').flatMap(c => [1, -1].map(d => [(c.s - d * (c.half + 0.4)) * m, d])); };
/** Серпанок ясного дня: далекі плани світліші й холодніші. На low далина й так близько */
const HAZE = { low: 0.6, medium: 0.8, high: 1.05 };
export function createWorld({ scene, renderer, quality, region = 'east', wide }) {
  const { roads, terrain, land } = createLayout(region, { wide }), colliders = createColliders(), { root, sun } = createStage(scene, quality);
  const noise = makeNoise(renderer), stones = quality.id === 'low' ? null : makeStones(renderer), relief = quality.id === 'high' ? null : makeRelief(renderer, noise), spots = roads.sites.flatMap(t => [[-52, 100], [8, 100], [-52, 156], [8, 156]].map(([u, b]) => { const w = t.world(u, b); return new THREE.Vector3(w.x, t.y, w.z); }));
  const sl = roads.map.slabs, sc = sl ? roads.nearestRing(...sl.near).s : 0, slabs = sl ? [sc - sl.half, sc + sl.half] : [0, 0];
  const mat = { ground: terrainMaterial(roads, relief), road: roadMaterial(slabs, brakeLines(roads), quality.id !== 'low', roads.network.holes.map(h => { const p = roads.at(h.s, h.lat, {}); return { at: new THREE.Vector4(p.x, p.z, h.r, h.depth), on: new THREE.Vector2(h.s * Math.round(roads.L / 12) * 12 / roads.L, h.lat) }; }), roads.streets.flatMap(z => [0, -roads.L, roads.L].map(o => [z.s - z.half + o, z.s + z.half + o]).filter(([a, b]) => b > 0 && a < roads.L).map(q => q.map(s => s * Math.round(roads.L / 12) * 12 / roads.L)))), yard: yardMaterial(spots) };
  if (quality.id === 'low') for (const m of [mat.ground, mat.road, mat.yard]) m.defines.TREE_SHADE = '';   // проста тінь дерев (trees.js)
  if (quality.id === 'medium') for (const m of [mat.ground, mat.road]) m.defines.SHADE_LOD = '';   // render/shade.js: тінь читаємо з явним рівнем, картинка та сама
  const still = m => { m.matrixAutoUpdate = false; m.updateMatrix(); return m; };
  const chunks = buildTerrainChunks(terrain, land.pack).map(g => { const m = still(new THREE.Mesh(g, mat.ground)); m.receiveShadow = true; root.add(m); return m; });
  for (const g of buildRoadGeometries(roads)) { const m = still(new THREE.Mesh(g, mat.road)); m.receiveShadow = true; root.add(m); }
  for (const s of roads.sites) { const m = still(new THREE.Mesh(buildYardGeometry(s), mat.yard)); m.receiveShadow = true; root.add(m); }
  // ── збудоване людиною: дорожня обстановка, села й міста, двори сайтів ──
  const ctx = { low: quality.id === 'low', roads, terrain, land, colliders, props: new Props(), decals: new Decals(), wires: new Wires(), signs: new SignMesh(), atlas: createSignAtlas(), lamps: [], pools: [], heads: [], smoke: [], fires: [], knock: createKnock(terrain), instance: (id, i) => ({ set: (k, t) => tilt(id, i, t), reset: () => wayside.set(id, i, stood.get(id + i)) }) };
  /** Екземпляр реквізиту, що падає: та сама поза, що й у вершин */
  const stood = new Map(), M4 = new THREE.Matrix4(), M5 = new THREE.Matrix4();
  function tilt(id, i, t) { const key = id + i; if (!stood.has(key)) stood.set(key, wayside.get(id, i)); wayside.set(id, i, fallPose(t, M5.fromArray(stood.get(key)), M4).elements); }
  Object.assign(ctx, buildRoadside(ctx)); const facade = facadeMaterial(); ctx.city = createCity(); const towns = buildSettlements(ctx), city = ctx.city.meshes(root, facade); buildSites(ctx); furnishSquare(ctx, towns.garden, towns.taken); furnishCampus(ctx, towns.garden); furnishHalushka(ctx, towns.taken); furnishVerge(ctx, towns.taken, quality.id === 'low'); const flags = placeFlags(ctx, towns, towns.taken);
  for (const p of roads.plazas) { const m = still(new THREE.Mesh(buildPlazaGeometry(roads, p), plazaMaterial(p))); m.receiveShadow = true; m.name = 'plaza'; root.add(m, flagMesh(p)); }
  for (const s of roads.sites) if (s.campus) { const m = still(new THREE.Mesh(buildCampusGeometry(s, roads), campusMaterial(s))); m.receiveShadow = true; m.name = 'campus'; root.add(m); }
  const painted = paintedMaterial(), labels = createLabels(), landmarks = createLandmarks({ places: roads.map.places, terrain, root, colliders, quality, material: painted, facade, labels }), wayside = createWayside({ at: placeWayside(ctx, towns.taken, towns.garden), material: painted, root, quality });
  furnishTrolley(ctx, towns.taken);
  root.add(flagsMesh(flags, quality.id === 'low')); const story = createStory({ roads, terrain, colliders, material: painted, root, quality });
  // тимчасові знаки й світлофори біля дорожніх робіт: місце в спільних сітках і в атласі тримаємо заздалегідь
  for (const n of [30, 40, 50, 60, 70]) ctx.atlas.face.limit(n); for (const k of ['works', 'lightAhead', 'endAll']) ctx.atlas.face[k](); for (const d of [1, -1]) { ctx.atlas.face.narrow(d); ctx.atlas.face.chevron(d); for (let k = 0; k < 3; k++) ctx.heads.push({ id: 'works:' + d, k, x: 0, y: -500, z: 0, h: 0 }); } ctx.signs.reserve(FACES);
  const built = propsMaterial(quality), signMat = ctx.atlas.material(), props = ctx.props.meshes(built, root), lampTex = lampMap(ctx.lamps.concat(ctx.centre?.light ?? [], ctx.avenues?.light ?? []), roads.map.half, quality.id === 'low' ? 1024 : 2048);
  for (const q of [ctx.centre, ctx.avenues]) if (q) { for (const p of q.plates) labels.add(p.l, p.x, p.y, p.z, p.h, p.lit); if (q.iron) root.add(q.iron()); for (const f of q.meshes ?? []) root.add(f(built)); }
  const texts = labels.mesh(); if (texts) root.add(texts);
  root.add(ctx.signs.mesh(signMat), ctx.decals.mesh(), ctx.wires.mesh()); const heads = lightHeads(ctx.heads), glow = glowMesh(ctx.lamps), marker = markerMesh(), rainM = rainMesh(quality); root.add(heads.mesh, heads.glow, glow, smokeMesh(ctx.smoke, quality), marker, rainM);
  const busy = new Map(); for (const t of towns.taken) { const k = (t.x >> 6) * 4096 + (t.z >> 6); for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) { const q = k + a * 4096 + b; busy.has(q) ? busy.get(q).push(t) : busy.set(q, [t]); } }
  const blocked = (x, z) => { const a = busy.get((x >> 6) * 4096 + (z >> 6)); if (a) for (const t of a) if ((t.x - x) ** 2 + (t.z - z) ** 2 < (t.r + 2.5) ** 2) return true; return false; };
  const wood = plantTrees(roads, terrain, land, quality.trees * (quality.id === 'low' ? 3 : 3.4), blocked, towns.garden), trees = createTrees({ renderer, quality, trees: wood, root });
  const field = new THREE.Group(); field.name = 'crops'; root.add(field);
  const grass = createGrass({ quality, roads, terrain, land, root }), crops = createCrops({ quality, crops: plantCrops(roads, terrain, { ...land, pine: land.forest }, quality.id === 'high' ? 170 : quality.id === 'low' ? 70 : 120), root: field });
  addTrunks(colliders, roads, wood);
  // кущі біля дороги: під колесами приминаються
  for (let i = 0; i < wood.n; i++) { const o = i * 8, d = wood.d, s = d[o + 3]; if (d[o + 4] !== 4 || !((roads.nearestRing(d[o], d[o + 2], 40)?.dist ?? 99) < 40)) continue; ctx.knock.add({ kind: 'bush', x: d[o], y: d[o + 1], z: d[o + 2], r: 0.7 * s }, [{ set: k => { d[o + 3] = s * (1 - 0.62 * k); }, reset: () => { d[o + 3] = s; } }]); }
  const winter = createWinter(ctx, root);
  scene.fog = new THREE.FogExp2(0xa9c4dc, 0.6 / quality.viewDist); U.uFogDens.value = 0.6 / quality.viewDist;
  const sky = createSky({ scene, renderer, quality }), water = createWater({ sky, roads, root, terrain });
  // сонце й місяць – одне напрямлене світло; тінь стоїть на сітці текселів і не «пливе»
  const SH = quality.id === 'high' ? 85 : 62;
  if (quality.shadows) { sun.shadow.mapSize.set(quality.shadowMap, quality.shadowMap); const c = sun.shadow.camera; c.left = c.bottom = -SH; c.right = c.top = SH; c.near = 10; c.far = 520; sun.shadow.normalBias = 0.06; sun.shadow.bias = -0.0002; }
  const ax = new THREE.Vector3(), ay = new THREE.Vector3(), az = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), c0 = new THREE.Vector3();
  function placeSun(focus, box) {
    az.copy(sky.state.light); ax.crossVectors(UP, az).normalize(); ay.crossVectors(az, ax); c0.copy(focus); if (box) { c0.x -= Math.sin(box.heading) * SH * 0.35; c0.z -= Math.cos(box.heading) * SH * 0.35; }
    const t = 2 * SH / Math.max(1, quality.shadowMap), u = Math.round(c0.dot(ax) / t) * t, v = Math.round(c0.dot(ay) / t) * t, w = c0.dot(az); sun.target.position.set(0, 0, 0).addScaledVector(ax, u).addScaledVector(ay, v).addScaledVector(az, w);
    sun.position.copy(sun.target.position).addScaledVector(az, 260); sun.color.copy(sky.state.sunCol); sun.intensity = sky.state.sunI;
  }
  const works = createWorks({ ...ctx, heads, material: built, root, quality }), bump = createBump({ ...ctx, material: built, root, quality }), fair = createFair({ ...ctx, material: built, root, quality }), situations = situationPlaces(roads);
  const lights = new Map(ctx.heads.map(h => [h.id, /:(out|back)$/.test(h.id) ? 'red' : 'green']));      // вузол: свій стан у кожного плеча ('x_poltava:in'); світлофор без вузла – один id, поперечна вулиця навпаки
  for (const [id, state] of lights) heads.set(id, state);
  // справжнє світло дістається лише найближчому ліхтарю й печі: решту дає спечена карта
  const bulbs = quality.id === 'low' ? [] : [0, 1].map(() => { const l = new THREE.PointLight(0xffc27a, 0, 34, 1.6); l.userData.src = null; root.add(l); return l; }), hot = ctx.fires.map(f => ({ ...f, fire: 1 })), src = [...ctx.lamps, ...hot];
  function bulbsAt(focus, dt) {
    for (let k = 0; k < bulbs.length; k++) {
      const l = bulbs[k]; let best = null, bd = 45 * 45; for (let i = k ? ctx.lamps.length : 0; i < (k ? src.length : ctx.lamps.length); i++) { const q = src[i], d = (q.x - focus.x) ** 2 + (q.z - focus.z) ** 2; if (d < bd) { bd = d; best = q; } }
      const s = l.userData.src, on = s && s === best ? (s.fire ? 110 * (0.85 + 0.15 * Math.sin(time * 11) * Math.sin(time * 7.3)) * (0.35 + 0.65 * U.uNight.value) : 95 * s.pow * U.uNight.value) : 0; l.intensity += (on - l.intensity) * Math.min(1, dt * 7);
      if (s !== best && l.intensity < 1) { l.userData.src = best; if (best) { l.position.set(best.x, best.y, best.z); l.color.setRGB(...(best.fire ? [1, 0.36, 0.1] : best.col)); } }
    }
  }
  // шар туману: верх на висоті mistY, і він поволі йде за дорогою. under – чи ми в шарі (1) чи над ним (0). Поки туман не почався, кожні 10 м питаємо, чи годиться місце
  const was = new THREE.Vector3(NaN, 0, 0), spot = {}; let mistY = 0, under = 1, places = null, walked = 0, from = NaN;
  function mayStart(m) { if (!weather.waiting()) { from = NaN; return false; } if ((walked += m) < 10) return false; walked = 0; const p = roads.nearestRing(was.x, was.z, 15), s = p ? p.s : NaN, d = roads.wrapD(s, from); from = s; return Math.abs(d) < 60 && (places ??= fogPlaces(roads))(s, d); }
  function mistAt(focus) {
    const m = Math.hypot(focus.x - was.x, focus.z - was.z); was.copy(focus); if (!(m < 60)) { mistY = focus.y + TOP; from = NaN; } else if (m) { weather.travel(m, mayStart(m)); mistY += (focus.y + TOP - mistY) * Math.min(1, m / 400); } under = clamp(1.6 - (focus.y + TOP - mistY) / 14, 0, 1);
  }
  const weather = createWeather(); let hours = 15, gloomSky = 0, time = 0, dirty = true, started = false, skyT = 0;
  return {
    roads, sites: roads.sites.map(s => ({ id: s.id, city: s.city, name: s.name, kind: s.kind, spawn: s.spawn, dock: s.dock, door: s.door })),
    heightAt: terrain.heightAt, surfaceAt: roads.surfaceKind, nearestRoad: roads.nearestRoad, route: roads.route, collidersNear: colliders.near,
    network: roads.network, setLights(id, state) { const ok = lights.has(id); if (ok && lights.get(id) !== state) { lights.set(id, state); heads.set(id, state); } return ok; },
    setTime(h) { hours = ((h % 24) + 24) % 24; dirty = true; }, 
    /** 'clear' | 'rain' | 'snow' | 'fog'. Сніг лягає й тане одразу: вмикати на початку рейсу. Туман сам чекає місця за містом; now = true – густий одразу, де б ми не були (для знімків) */
    setWeather(w, now) { weather.set(w, now); if (weather.jump) { weather.jump = false; dirty = true; started = false; } }, isNight: () => U.uNight.value > 0.5, get wetness() { return weather.wet; }, /** Туман 0…1: рідшає сам, що далі їдеш */ get fog() { return weather.fog; }, get snow() { return weather.snow; },
    /** Коли лежить сніг: 1 – під колесом накатана колія до асфальту чи розчищений двір, 0 – сніг */
    trackAt: createTracks(roads),
    /** Дорожні ситуації (docs/briefs/v4_road_situations.md). situations(id) → [{ s, dir }] – де вона може бути; setSituation(traffic.situation | null) – вигляд, можна щокадру; невідомий id нічого не міняє */
    situations, setSituation(q) { works.set(q); bump.set(q); fair.set(q); }, get works() { return works.plan; },
    /** Сюжет: вітряк на пагорбі, стан 0…5; стелаж і стіл у дворі кузні; рука у воротах цеху мехатроніки, 0 або 1; пірс і човен у Світловодську, 0…3 */
    setMill: story.setMill, setForgeYard: story.setForgeYard, setArm: story.setArm, setBoat: story.setBoat, filmPier: story.filmPier,
    /** Впізнавані місця з фактичними координатами (зупинок із петриківським розписом кілька – id той самий) */
    places: roads.map.places.filter(p => p.at && !p.own).map(p => { const q = p.mark && roads.plazas.find(t => t.id === p.id)?.world(...p.mark); return { id: p.id, x: q?.x ?? p.at[0], z: q?.z ?? p.at[1] }; }).concat(roads.wayside.filter(w => w.place).map(w => ({ id: w.id, x: w.x, z: w.z }))),
    setMarker(id) { const s = roads.sites.find(q => q.id === id); marker.visible = !!s; if (s) { marker.position.set(s.dock.x, s.y, s.dock.z); marker.rotation.y = s.dock.heading; } },
    /** Знаки, стовпчики, паркани й кущі падають самі, коли їх торкнеться тягач (box) чи причіп (trailer). onFall(f): f({ kind, soft, x, z, nx, nz, speed, mass }) – той самий об'єкт щоразу; standUp() – усе знову стоїть */
    onFall: ctx.knock.on, standUp: ctx.knock.reset, knock: ctx.knock,
    update(dt, focus, box, trailer) {
      time += dt; U.uTime.value = time; U.uFocus.value.copy(focus); weather.step(dt); mistAt(focus); const { rain, snow, fall, gloom } = weather; U.uWet.value = weather.wet; U.uRain.value = rain; U.uSnow.value = snow; U.uFall.value = fall; field.visible = snow === 0; rainM.userData.follow(dt, focus, box);
      skyT -= dt; if (dirty && (skyT <= 0 || !started)) { labels.slot('temperature', temperature(weather.kind, hours)); sky.set(hours, gloom, !started); gloomSky = gloom; dirty = false; started = true; skyT = 0.1; } else if (Math.abs(gloom - gloomSky) > 0.04 || (weather.settled() && gloomSky !== gloom)) dirty = true;
      sky.update(dt); placeSun(focus, box); bulbsAt(focus, dt); landmarks.update(focus); story.update(focus, dt); works.update(dt, focus, box); bump.update(dt, focus, box, U.uSnow.value > 0.5); fair.update(dt, focus, box, U.uSnow.value > 0.5); ctx.knock.update(dt, box, trailer); wayside.update(focus); trees.update(focus, sky.state.light); grass.update(focus); crops.update(focus, box, trailer); winter.update(snow); const mist = 0.3 + 5.5 * Math.max(0, 1 - Math.abs(hours - 6.4) / 2.4) + 2.4 * Math.max(0, 1 - Math.abs(hours - 19) / 1.4) + rain * 0.55 + fall * 0.37, fog = weather.fog; const V = U.uVeil.value; U.uMist.value = mist * (1 - Math.min(1, fog * 3)); V[0] = THICK * fog; V[1] = mistY; V[2] = fog * under; sun.intensity *= 1 - 0.92 * Math.min(1, fog * 1.3) * under; scene.environmentIntensity = 1 + 0.3 * fog * under; U.uFogDens.value = (HAZE[quality.id] + rain + fall * 0.9) / quality.viewDist;
      for (let i = 0; i < chunks.length; i++) { const m = chunks[i], c = m.geometry.userData.center, d = Math.max(Math.abs(c[0] - focus.x), Math.abs(c[1] - focus.z)) - 160, far = quality.viewDist * 1.9; m.visible = d < far; const ix = LOD[d < 420 ? 0 : d < 1000 ? 1 : 2]; if (m.geometry.index !== ix) m.geometry.setIndex(ix); }
      const sight = 1 - (quality.id === 'low' ? 0.2 : 0.45) * fog * fog * under; ctx.props.cull(focus, quality.viewDist * sight); city.cull(focus, quality.viewDist * 1.6 * sight);
    },
    stats: { trees: wood.n, treesWanted: wood.wanted, props: ctx.props.stats, waiting: landmarks.waiting, wayside: wayside.count, lamps: ctx.lamps.length, flags: flags.length, colliders: colliders.count }, dispose() { works.dispose(); bump.dispose(); fair.dispose(); labels.dispose(); trees.dispose(); grass.dispose(); crops.dispose(); sky.dispose(); noise.dispose(); stones?.dispose(); relief?.dispose(); lampTex.dispose(); mat.ground.userData.dispose(); built.userData.dispose(); signMat.userData.dispose(); scene.remove(root); root.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); o.dispose?.(); }); scene.background = null; scene.fog = null; }
  };
}
