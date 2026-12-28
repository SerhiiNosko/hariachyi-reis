// 3D-мапа слободи: рельєф, річка, ліс, будівлі, дим, робітники, день і ніч.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { MAKERS, makePlot, makeWorker, makeProductStack, makeCart, M } from './models.js';

export const PLOTS = [
  { x: 0, z: 0, rot: 0 }, { x: -16, z: 6, rot: 0.5 }, { x: 15, z: -3, rot: -0.4 },
  { x: -17, z: -14, rot: 0.3 }, { x: 1, z: -17, rot: 0 }, { x: 19, z: -19, rot: -0.3 },
  { x: -30, z: -1, rot: 0.9 }, { x: 30, z: 9, rot: -0.9 }, { x: -8, z: 20, rot: 0.2 }, { x: 15, z: 19, rot: -0.2 }
];
const RIVER_Z = -36;
// кінці доріг до замовників: схід (місто) і захід (ярмарок)
const EDGES = [{ x: 125, z: 14 }, { x: -125, z: 6 }];

function distSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, k = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - ax - k * dx, pz - az - k * dz);
}
function hash(x, z) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
function noise(x, z) {
  return Math.sin(x * 0.045) * Math.cos(z * 0.05) * 4 + Math.sin(x * 0.11 + z * 0.07) * 1.6 + Math.sin(x * 0.23 - z * 0.19) * 0.5;
}
export function heightAt(x, z) {
  const r = Math.hypot(x, z * 1.1);
  const flat = Math.min(1, Math.max(0, (r - 38) / 30));
  let h = noise(x, z) * flat + flat * flat * 6;
  const dr = Math.abs(z - RIVER_Z - Math.sin(x * 0.04) * 4);
  if (dr < 9) h = h * (dr / 9) - (1 - dr / 9) * 2.2;
  return h;
}

function makeSpriteTexture(inner, outer) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, inner); g.addColorStop(1, outer);
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class World {
  constructor(canvas, { onPick, onHover }) {
    this.onPick = onPick; this.onHover = onHover;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.55;
    const scene = this.scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xc9d6dc, 90, 230);

    const cam = this.camera = new THREE.PerspectiveCamera(42, 1, 0.5, 600);
    cam.position.set(38, 42, 52);
    const ctl = this.controls = new OrbitControls(cam, canvas);
    ctl.target.set(0, 0, -2); ctl.enableDamping = true; ctl.dampingFactor = 0.08;
    ctl.minDistance = 22; ctl.maxDistance = 120; ctl.minPolarAngle = 0.35; ctl.maxPolarAngle = 1.22;
    ctl.screenSpacePanning = false;
    ctl.addEventListener('change', () => {
      const t = ctl.target; const lim = 45;
      const cx = Math.max(-lim, Math.min(lim, t.x)), cz = Math.max(-lim, Math.min(lim, t.z));
      if (cx !== t.x || cz !== t.z) { cam.position.x += cx - t.x; cam.position.z += cz - t.z; t.x = cx; t.z = cz; }
    });

    // небо і світло
    this.sky = new Sky(); this.sky.scale.setScalar(450); scene.add(this.sky);
    const su = this.sky.material.uniforms;
    su.turbidity.value = 6; su.rayleigh.value = 1.6; su.mieCoefficient.value = 0.004; su.mieDirectionalG.value = 0.85;
    this.hemi = new THREE.HemisphereLight(0xdfeaff, 0x5a4a36, 0.9); scene.add(this.hemi);
    const sun = this.sun = new THREE.DirectionalLight(0xfff1dc, 3.2);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera; sc.left = -60; sc.right = 60; sc.top = 60; sc.bottom = -60; sc.near = 10; sc.far = 260;
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
    scene.add(sun, sun.target);

    this.buildTerrain();
    this.buildRiver();
    this.buildForest();
    this.buildRoads();
    this.buildRivalTowns();

    this.plotObjs = PLOTS.map((p, i) => {
      const holder = new THREE.Group(); holder.position.set(p.x, heightAt(p.x, p.z), p.z); holder.rotation.y = p.rot;
      holder.userData.plot = i; scene.add(holder); return holder;
    });
    this.ring = new THREE.Mesh(new THREE.RingGeometry(5.2, 5.7, 40), new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.85, depthWrite: false }));
    this.ring.rotation.x = -Math.PI / 2; this.ring.visible = false; scene.add(this.ring);
    this.hoverRing = this.ring.clone(); this.hoverRing.material = this.ring.material.clone(); this.hoverRing.material.opacity = 0.35; scene.add(this.hoverRing);

    // дим і іскри
    this.smokeTex = makeSpriteTexture('rgba(255,255,255,0.55)', 'rgba(255,255,255,0)');
    this.sparkTex = makeSpriteTexture('rgba(255,220,140,1)', 'rgba(255,90,0,0)');
    this.particles = [];
    this.lights = [];
    this.workers = [];
    this.time = 0; this.dayFrac = 0.35;

    this.raycaster = new THREE.Raycaster(); this.mouse = new THREE.Vector2();
    let down = null;
    canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
    canvas.addEventListener('pointerup', e => {
      if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) { const p = this.pick(e); if (p != null) this.select(p); this.onPick(p); }
      down = null;
    });
    canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { const p = this.pick(e); this.hover(p); } });

    this.resize(); window.addEventListener('resize', () => this.resize());
    this.clock = new THREE.Clock();
  }

  buildTerrain() {
    const size = 260, seg = 130;
    const g = new THREE.PlaneGeometry(size, size, seg, seg); g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position, col = [];
    const grass = new THREE.Color(0x7d9a4c), grass2 = new THREE.Color(0x5f7f3a), sand = new THREE.Color(0xc9b58a), dirt = new THREE.Color(0x9c8a68), c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i), h = heightAt(x, z);
      pos.setY(i, h);
      c.copy(grass).lerp(grass2, Math.min(1, Math.max(0, hash(x, z) * 0.6 + h * 0.05)));
      const dr = Math.abs(z - RIVER_Z - Math.sin(x * 0.04) * 4);
      if (dr < 11) c.lerp(sand, 1 - dr / 11);
      if (Math.hypot(x, z) < 34) c.lerp(dirt, 0.18 * (1 - Math.hypot(x, z) / 34));
      col.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }));
    m.receiveShadow = true; this.scene.add(m);
  }

  buildRiver() {
    const g = new THREE.PlaneGeometry(260, 16, 80, 1); g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i); pos.setZ(i, pos.getZ(i) + RIVER_Z + Math.sin(x * 0.04) * 4); }
    this.water = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x3f7f93, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.88 }));
    this.water.position.y = -0.9; this.scene.add(this.water);
    // водяне колесо біля кузні
    const wheel = new THREE.Group();
    for (let i = 0; i < 10; i++) {
      const paddle = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.2, 1.6), M('timber', 0x6b4a30));
      paddle.position.set(0, Math.cos(i / 10 * Math.PI * 2) * 2, Math.sin(i / 10 * Math.PI * 2) * 2);
      paddle.rotation.x = -i / 10 * Math.PI * 2; wheel.add(paddle);
    }
    const rim = new THREE.Mesh(new THREE.TorusGeometry(2, 0.12, 6, 20), M('timberDark', 0x4a3322)); rim.rotation.y = Math.PI / 2; wheel.add(rim);
    wheel.position.set(-38, 0.2, RIVER_Z + Math.sin(-38 * 0.04) * 4 + 2.5); wheel.rotation.y = Math.PI / 2;
    wheel.traverse(o => { o.castShadow = true; }); this.scene.add(wheel); this.waterWheel = wheel;
  }

  buildForest() {
    const trunkG = new THREE.CylinderGeometry(0.18, 0.25, 1.6, 5); trunkG.translate(0, 0.8, 0);
    const crownG = new THREE.ConeGeometry(1.4, 3.8, 7); crownG.translate(0, 3.2, 0);
    const roundG = new THREE.IcosahedronGeometry(1.6, 0); roundG.translate(0, 2.8, 0);
    const spots = [];
    for (let i = 0; i < 900 && spots.length < 380; i++) {
      const x = (hash(i, 1.3) - 0.5) * 240, z = (hash(2.1, i) - 0.5) * 240;
      const r = Math.hypot(x, z * 1.1), dr = Math.abs(z - RIVER_Z - Math.sin(x * 0.04) * 4);
      if (r < 44 || dr < 10 || Math.hypot(x + 78, z + 78) < 16 || Math.hypot(x - 92, z + 70) < 16 || EDGES.some(e => distSeg(x, z, 6, 8, e.x, e.z) < 4)) continue;
      spots.push([x, heightAt(x, z), z, 0.7 + hash(x, z) * 0.7, hash(z, x)]);
    }
    const trunks = new THREE.InstancedMesh(trunkG, M('trunk', 0x5a3e28), spots.length);
    const conifers = spots.filter(s => s[4] > 0.45), leafy = spots.filter(s => s[4] <= 0.45);
    const cones = new THREE.InstancedMesh(crownG, M('pine', 0x3f5f32), conifers.length);
    const rounds = new THREE.InstancedMesh(roundG, M('leaf', 0x6b8a3a), leafy.length);
    const o = new THREE.Object3D();
    spots.forEach((s, i) => { o.position.set(s[0], s[1], s[2]); o.scale.setScalar(s[3]); o.rotation.y = s[4] * 6; o.updateMatrix(); trunks.setMatrixAt(i, o.matrix); });
    conifers.forEach((s, i) => { o.position.set(s[0], s[1], s[2]); o.scale.setScalar(s[3]); o.updateMatrix(); cones.setMatrixAt(i, o.matrix); });
    leafy.forEach((s, i) => { o.position.set(s[0], s[1], s[2]); o.scale.setScalar(s[3]); o.rotation.y = s[4] * 9; o.updateMatrix(); rounds.setMatrixAt(i, o.matrix); });
    [trunks, cones, rounds].forEach(m => { m.castShadow = true; m.receiveShadow = true; this.scene.add(m); });
  }

  /** Слободи-суперники на горизонті (кольори — як у рейтингу) */
  buildRivalTowns() {
    this.rivalChimneys = [];
    const towns = [{ x: -78, z: -78, color: 0x7fb0d6 }, { x: 92, z: -70, color: 0xc98bd6 }];
    for (const tw of towns) {
      const g = new THREE.Group(); g.position.set(tw.x, heightAt(tw.x, tw.z), tw.z);
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * Math.PI * 2, r = 7 + (i % 2) * 3;
        const b = MAKERS[i % 3 === 0 ? 'forge' : i % 3 === 1 ? 'store' : 'hall']();
        b.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); b.rotation.y = -a; b.scale.setScalar(0.8); g.add(b);
        if (b.userData.chimney) this.rivalChimneys.push({ obj: b });
      }
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 12, 6), M('iron', 0x3d4145)); pole.position.y = 6; g.add(pole);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(4, 2.4), new THREE.MeshStandardMaterial({ color: tw.color, side: THREE.DoubleSide, flatShading: true }));
      flag.position.set(2, 10.6, 0); g.add(flag);
      this.scene.add(g);
    }
  }

  buildRoads() {
    const mat = M('road', 0xb3a07c, { roughness: 1 });
    for (const e of EDGES) {
      const mid = { x: 6, z: 8 }, dx = e.x - mid.x, dz = e.z - mid.z, len = Math.hypot(dx, dz), n = 40;
      for (let i = 0; i < n; i++) {
        const x = mid.x + dx * (i + 0.5) / n, z = mid.z + dz * (i + 0.5) / n;
        const seg = new THREE.Mesh(new THREE.PlaneGeometry(3, len / n + 0.3), mat); seg.rotation.x = -Math.PI / 2;
        seg.rotation.z = -Math.atan2(dx, dz); seg.position.set(x, heightAt(x, z) + 0.06, z); seg.receiveShadow = true; this.scene.add(seg);
      }
    }
    PLOTS.forEach((p, i) => {
      if (i === 0) return;
      const len = Math.hypot(p.x, p.z) - 5;
      const g = new THREE.PlaneGeometry(2.4, len, 1, 12); g.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(g, mat);
      const mx = p.x / 2, mz = p.z / 2;
      m.position.set(mx, heightAt(mx, mz) + 0.05, mz); m.rotation.y = Math.atan2(p.x, p.z);
      m.receiveShadow = true; this.scene.add(m);
    });
  }

  /** Поставити/оновити будівлю на ділянці. Модель — з models.js або з плагіна процесу (buildingModel). */
  setPlot(i, type, active = false, processes = {}) {
    const h = this.plotObjs[i];
    if (h.userData.type !== type) {
      h.clear();
      const plug = Object.values(processes).find(p => p.building === type && p.buildingModel);
      const obj = !type ? makePlot() : plug ? plug.buildingModel() : MAKERS[type]();
      h.add(obj); h.userData.type = type; h.userData.model = obj;
      if (obj.userData.light) {
        const L = new THREE.PointLight(obj.userData.light.color, 0, 14, 1.6);
        L.position.copy(obj.userData.light.pos); obj.add(L); h.userData.pl = L;
      } else h.userData.pl = null;
      h.userData.pile = null;
      if (type) this.burst(h.position);
    }
    h.userData.active = active;
  }

  /** Готова продукція і брак біля майстерні: видно, скільки вже зроблено */
  setPiles(piles) {
    this.plotObjs.forEach((h, i) => {
      const p = piles[i];
      const key = p ? `${p.product?.shape}:${p.good}:${p.scrap}` : '';
      if (h.userData.pileKey === key) return;
      h.userData.pileKey = key;
      if (h.userData.pile) { h.remove(h.userData.pile); h.userData.pile = null; }
      if (!p) return;
      const g = makeProductStack(p.product, Math.min(36, p.good));
      g.position.set(5.2, 0.15, 3.6);
      if (p.scrap > 0) {
        const r = Math.min(1.4, 0.35 + p.scrap * 0.06);
        const heap = new THREE.Mesh(new THREE.ConeGeometry(r, r * 0.7, 7), M('rust', 0x7a3f22, { roughness: 1 }));
        heap.position.set(-1.6, r * 0.35, 0.4); heap.castShadow = true; g.add(heap);
      }
      h.add(g); h.userData.pile = g;
    });
  }

  /** Підводи з товаром, що їдуть до замовників */
  setShipments(list) {
    this.carts = this.carts || new Map();
    const alive = new Set(list.map(s => s.uid));
    for (const [uid, c] of this.carts) if (!alive.has(uid)) { this.scene.remove(c); this.carts.delete(uid); }
    for (const sh of list) {
      let c = this.carts.get(sh.uid);
      if (!c) { c = makeCart(sh.product); this.scene.add(c); this.carts.set(sh.uid, c); }
      const a = PLOTS[sh.from], mid = { x: 6, z: 8 }, end = EDGES[sh.side];
      const inbound = sh.dir === 'in', t = inbound ? 1 - sh.t : sh.t, k1 = 0.15; // вхідна підвода їде від краю мапи до складу
      const P = t < k1 ? { x: a.x + (mid.x - a.x) * t / k1, z: a.z + (mid.z - a.z) * t / k1 } : { x: mid.x + (end.x - mid.x) * (t - k1) / (1 - k1), z: mid.z + (end.z - mid.z) * (t - k1) / (1 - k1) };
      const tgt = t < k1 ? mid : end;
      c.position.set(P.x, heightAt(P.x, P.z), P.z);
      c.rotation.y = Math.atan2(tgt.x - P.x, tgt.z - P.z) + (inbound ? Math.PI : 0);
      c.userData.wheels.forEach(w => { w.rotation.x = -t * 400; });
    }
  }

  burst(pos) {
    for (let i = 0; i < 24; i++) this.spawn(this.smokeTex, pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 8, 0.5, (Math.random() - 0.5) * 6)),
      new THREE.Vector3((Math.random() - 0.5) * 2, 1 + Math.random() * 2, (Math.random() - 0.5) * 2), 1.6, 0xd8cfc0, 2.2);
  }

  spawn(tex, pos, vel, life, color, size) {
    let p = this.particles.find(q => !q.alive);
    if (!p) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
      this.scene.add(s); p = { s }; this.particles.push(p);
    }
    p.s.material.map = tex; p.s.material.color.set(color); p.s.material.blending = tex === this.sparkTex ? THREE.AdditiveBlending : THREE.NormalBlending;
    p.s.position.copy(pos); p.s.visible = true; Object.assign(p, { vel, life, age: 0, alive: true, size });
  }

  setWorkers(n) {
    while (this.workers.length < n) {
      const w = makeWorker([0x7a4b3a, 0x4b5a7a, 0x5a6b3e, 0x8a6a3a][this.workers.length % 4]);
      w.position.set(PLOTS[1].x, 0, PLOTS[1].z); this.scene.add(w);
      this.workers.push({ obj: w, from: 1, to: 0, t: Math.random(), speed: 0.05 + Math.random() * 0.03 });
    }
  }

  pick(e) {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.mouse, this.camera);
    const hits = this.raycaster.intersectObjects(this.plotObjs, true);
    for (const h of hits) { let o = h.object; while (o && o.userData.plot == null) o = o.parent; if (o) return o.userData.plot; }
    return null;
  }
  select(i) { if (i == null) { this.ring.visible = false; return; } const p = this.plotObjs[i].position; this.ring.position.set(p.x, p.y + 0.25, p.z); this.ring.visible = true; }
  hover(i) {
    if (i === this._hov) return; this._hov = i;
    this.renderer.domElement.style.cursor = i == null ? 'grab' : 'pointer';
    if (i == null) { this.hoverRing.visible = false; return; }
    const p = this.plotObjs[i].position; this.hoverRing.position.set(p.x, p.y + 0.2, p.z); this.hoverRing.visible = true;
    this.onHover?.(i);
  }

  resize() {
    const c = this.renderer.domElement, w = c.clientWidth, h = c.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }

  /** dayFrac: 0 = північ, 0.5 = полудень */
  setDayTime(f) { this.dayFrac = f; }

  update() {
    const dt = Math.min(0.05, this.clock.getDelta()); this.time += dt;
    this.controls.update();
    // сонце
    const ang = (this.dayFrac - 0.25) * Math.PI * 2; // схід о 6:00
    const elev = Math.sin(ang), az = Math.cos(ang);
    const sunDir = new THREE.Vector3(az * 0.8, Math.max(elev, -0.3), 0.55).normalize();
    this.sky.material.uniforms.sunPosition.value.copy(sunDir);
    const day = THREE.MathUtils.smoothstep(elev, -0.12, 0.25);
    this.sun.position.copy(sunDir).multiplyScalar(120); this.sun.target.position.set(0, 0, 0);
    this.sun.intensity = 3.2 * day + 0.55; // місячне світло — щоб уночі слободу було видно
    this.sun.color.setHSL(0.09, 0.6, 0.55 + 0.35 * THREE.MathUtils.smoothstep(elev, 0, 0.5));
    if (day < 0.05) { this.sun.position.set(-40, 80, -30); this.sun.color.set(0x7d93c9); }
    this.hemi.intensity = 0.55 + 0.45 * day;
    this.hemi.color.setHSL(0.6, 0.35, 0.45 + 0.35 * day);
    this.renderer.toneMappingExposure = 0.45 + 0.12 * day;
    this.scene.fog.color.setHSL(0.58, 0.25, 0.22 + 0.58 * day);
    const night = 1 - day;
    M('win', 0xffb050).emissiveIntensity = night * 2.2;

    // анімації будівель
    this.plotObjs.forEach(h => {
      const o = h.userData.model; if (!o) return;
      const active = h.userData.active;
      if (o.userData.wheel && active) { if (o.userData.wheelAxis === 'z') o.userData.wheel.rotation.z += dt * 3; else if (o.userData.wheelAxis === 'y') o.userData.wheel.rotation.y += dt * 2; else o.userData.wheel.rotation.z += dt * 4; }
      if (o.userData.ember) o.userData.ember.material.emissiveIntensity = (active ? 2.2 : 0.7) + Math.sin(this.time * 9) * 0.25 + Math.sin(this.time * 23) * 0.15;
      if (h.userData.pl) h.userData.pl.intensity = (active ? 12 : 4) * (0.4 + night) * (0.85 + Math.sin(this.time * 13) * 0.15);
      if (o.userData.flag) { const pos = o.userData.flag.geometry.attributes.position; for (let i = 0; i < pos.count; i++) { const x = pos.getX(i) + 0.7; pos.setZ(i, Math.sin(this.time * 4 + x * 3) * 0.12 * x); } pos.needsUpdate = true; }
      if (o.userData.chimney && Math.random() < (active ? 0.5 : 0.08)) {
        const wp = o.localToWorld(o.userData.chimney.clone());
        this.spawn(this.smokeTex, wp, new THREE.Vector3(0.6 + Math.random() * 0.3, 1.4 + Math.random() * 0.6, (Math.random() - 0.5) * 0.4), 4, active ? 0x5d5750 : 0x9a948c, 1.2);
      }
      if (o.userData.ember && active && Math.random() < 0.35) {
        const wp = o.localToWorld(new THREE.Vector3(-5.2, 1.1, 1.3));
        this.spawn(this.sparkTex, wp, new THREE.Vector3((Math.random() - 0.5) * 3, 1 + Math.random() * 3, (Math.random() - 0.5) * 3), 0.6, 0xffc070, 0.35);
      }
    });
    if (this.waterWheel) this.waterWheel.rotation.x += dt * 0.6;
    for (const r of this.rivalChimneys) if (Math.random() < 0.12) {
      const wp = r.obj.localToWorld(r.obj.userData.chimney.clone());
      this.spawn(this.smokeTex, wp, new THREE.Vector3(0.6, 1.6, 0), 5, 0x6a645c, 2.2);
    }
    this.water.material.color.setHSL(0.53, 0.4, 0.1 + 0.3 * day);

    for (const p of this.particles) {
      if (!p.alive) continue;
      p.age += dt; if (p.age > p.life) { p.alive = false; p.s.visible = false; continue; }
      const k = p.age / p.life;
      p.s.position.addScaledVector(p.vel, dt);
      if (p.size < 0.5) p.vel.y -= 6 * dt;
      const sz = p.size * (p.size < 0.5 ? 1 - k : 1 + k * 2.5);
      p.s.scale.set(sz, sz, sz); p.s.material.opacity = (1 - k) * (p.size < 0.5 ? 1 : 0.7);
    }

    // робітники ходять між складом і майстернями, що працюють
    const activePlots = this.plotObjs.filter(h => h.userData.active).map(h => h.userData.plot);
    this.workers.forEach((w, i) => {
      w.t += dt * w.speed * 2;
      if (w.t >= 1) {
        w.t = 0; w.from = w.to;
        const targets = activePlots.length ? activePlots : [0, 2];
        w.to = w.from === 1 ? targets[(i + Math.floor(this.time)) % targets.length] : 1;
        if (w.to === w.from) w.to = 0;
      }
      const a = PLOTS[w.from], b = PLOTS[w.to];
      const ea = 4.5 / Math.max(5, Math.hypot(b.x - a.x, b.z - a.z));
      const tt = ea + (1 - 2 * ea) * w.t;
      // через центральну площу
      const mid = { x: 6, z: 8 }; // площа перед конторою
      const P = tt < 0.5 ? { x: a.x + (mid.x - a.x) * tt * 2, z: a.z + (mid.z - a.z) * tt * 2 } : { x: mid.x + (b.x - mid.x) * (tt - 0.5) * 2, z: mid.z + (b.z - mid.z) * (tt - 0.5) * 2 };
      const off = (i % 3 - 1) * 0.9;
      w.obj.position.set(P.x + off, heightAt(P.x, P.z) + Math.abs(Math.sin(this.time * 9 + i)) * 0.08, P.z + off);
      const tgt = tt < 0.5 ? mid : b; w.obj.rotation.y = Math.atan2(tgt.x - P.x, tgt.z - P.z);
      w.obj.userData.load.visible = w.from === 1;
    });

    this.renderer.render(this.scene, this.camera);
  }
}
