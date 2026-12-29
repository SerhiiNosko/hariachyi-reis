// Кабіна зсередини: обшивка, торпедо, кермо, руки, екрани, дзеркала, дрібниці, краплі й двірники.
// Система координат – та сама, що в кузова кабіни. Водій ліворуч, x = −0,56.
import * as THREE from 'three';
import { Kit, canvasTexture, rng } from './kit.js';
import { STATIONS, ROWS, WIN, MIRROR_YAW, MIRROR_Z, cellOf } from './tractor.js';
import { loft, sectionAt, stationPoint } from './shape.js';
import { drawCluster } from '../gauges.js';
import { drawNav, createNav } from '../nav.js';
import { createMirrors } from '../mirrors.js';
import { createInterior } from './interior.js';
import { steeringGeometry } from './steering.js';
import { createHands } from './hands.js';
import { createKeepsakes } from './keepsakes.js';
import { gridGeometry, stitches, shade, binnacle, console_, dashDetails, column, pillar, door, ceiling } from './dash.js';
import { createWindscreen } from './screen.js';
import { createPerson, sit } from '../../people/index.js';
import { wearGlasses } from './glasses.js';

const DX = -0.56, PI = Math.PI, K = { soft: 0x373533, hard: 0x42403d, deep: 0x171615, tan: 0x6a4630, light: 0x7d776c, seat: 0x3a3330, satin: 0xb9bdc0, thread: 0xc98a3c, glove: 0x7d4f2b, gloveD: 0x4c2f1b, sleeve: 0x22304a, sleeveD: 0x18223a, amber: 0xff9a3a };
const WHEEL = new THREE.Vector3(DX, 1.93, -4.16), TILT = -PI / 4, RIM = 0.225, GRIP = 0.0165, TURNS = 13;
const sm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Профіль торпедо в перерізі x: пари [z, y] від скла до колін водія. */
function dashProfile(x) {
  const bin = sm(0.44, 0.3, Math.abs(x - DX)), mid = sm(-0.26, -0.16, x) * sm(0.52, 0.4, x), right = sm(0.4, 0.6, x);
  const top = 2.03 - 0.085 * bin + 0.02 * mid - 0.015 * right, face = -4.44 + 0.05 * bin + mid * (0.01 + 0.13 * sm(-0.2, 0.44, x)) - 0.05 * sm(0.7, 1.15, x) + 0.02 * sm(-0.95, -1.15, x);
  const w = Math.abs(x), [hw, f, , rf, bulge] = sectionAt(2.0, 0.06), over = Math.max(0, w - (hw - rf)), glass = f - bulge * (1 - (x / hw) ** 2) + rf - Math.sqrt(Math.max(0, rf * rf - over * over));
  const q = Math.min(glass + 0.01, face - 0.2);
  return [[q, top - 0.05], [q + 0.05, top - 0.02], [(q + face) / 2, top], [face - 0.1, top + 0.004], [face - 0.035, top - 0.004], [face - 0.008, top - 0.02], [face, top - 0.045], [face - 0.012, top - 0.075], [face - 0.035, top - 0.09], [face - 0.03, top - 0.2], [face - 0.02, top - 0.3], [face - 0.03, 1.66], [face - 0.14, 1.5]];
}
const RAIN_FRAG = `varying vec2 vUv;uniform float uT,uRain,uWipe,uNight;uniform vec3 uSky;
float h1(vec2 p){p=fract(p*vec2(127.1,311.7));p+=dot(p,p+34.5);return fract(p.x*p.y);}
// час від останнього проходу щітки в точці: два двірники зі спільною фазою
float age(vec2 p){float T=1.45,a=9.;for(int i=0;i<2;i++){vec2 c=i==0?vec2(-.92,-.05):vec2(.10,-.05);vec2 d=p-c;float r=length(d);if(r<.16||r>1.0)continue;float g=atan(d.y,d.x)/2.75;if(g<0.||g>1.)continue;g=1.-g;float ph=mod(uT,T),u=g*T*.5,b=T-g*T*.5;float q=min(mod(ph-u,T),mod(ph-b,T));a=min(a,q);}return a;}
vec3 layer(vec2 p,float s,float k){vec2 q=p*s;q.y+=uT*k;vec2 i=floor(q),f=fract(q)-.5;float n=h1(i);vec2 o=vec2(h1(i+3.1),h1(i+7.7))-.5;float r=.10+.22*n;vec2 d=(f-o*.5)*vec2(1.,k>0.?.62:.9);float l=length(d);float life=fract(n*7.+uT*(.12+.2*n));float m=smoothstep(r,r*.62,l)*step(1.-uRain*.75,h1(i+1.7))*smoothstep(0.,.15,life);return vec3(m,d/r);}
void main(){vec2 p=vUv;float a=uWipe>.5?age(p):9.;float grow=uWipe>.5?clamp(a*.9,0.,1.):1.;
vec3 A=layer(p,46.,0.),B=layer(p+4.3,24.,0.),C=layer(p+1.7,15.,.55);float m=max(max(A.x*step(h1(floor(p*46.)),grow),B.x*step(.35,grow)*grow),C.x*step(.6,grow));vec2 n=A.x>B.x?(A.x>C.x?A.yz:C.yz):(B.x>C.x?B.yz:C.yz);
float up=clamp(.5-n.y*.75,0.,1.),rim=smoothstep(.45,1.,length(n));vec3 col=mix(uSky*1.15,uSky*.16,up);col+=vec3(1.)*smoothstep(.34,.12,length(n-vec2(-.28,.4)))*(1.-uNight*.75);
float film=uRain*.05*(1.-exp(-a*1.2));float al=m*(.34+.42*rim)+film;gl_FragColor=vec4(mix(uSky*.8,col,step(.01,m)),al*uRain);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;

export function createCabin({ cab, mats, quality, world, scene }) {
  const hi = quality.id === 'high', group = new THREE.Group(), kit = new Kit(!hi); group.name = 'cabin'; cab.add(group);
  const inside = createInterior(mats, quality), { M } = inside, glowU = inside.U.glow;

  // ---- обшивка: та сама поверхня, зсунута всередину
  const RI = ROWS.filter(y => y <= 3.22), inner = [1.45, ...RI.slice(2)], shell = loft(inner, STATIONS, { inset: 0.055, inward: true, cap: true, cls: (i, j) => { const c = cellOf(i, j, inner); return c === 'glass' ? null : inner[j] < 1.8 ? 'low' : 'up'; } });
  kit.add('plast', shell.low, K.hard); kit.add('cloth', shell.up, K.light); if (shell.paint) kit.add('cloth', shell.paint, K.light);
  // відкоси віконних прорізів
  const A = new THREE.Vector3(), B = new THREE.Vector3(), reveal = (path, col) => { const p = [], ix = []; path.forEach(([st, y], i) => { stationPoint(y, st, A); stationPoint(y, st, B, 0.055); p.push(A.x, A.y, A.z, B.x, B.y, B.z); if (i) { const a = i * 2 - 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2, a, a + 2, a + 1, a + 1, a + 2, a + 3); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); const n = g.toNonIndexed(); n.computeVertexNormals(); kit.add('plast', n, col); };
  const front = STATIONS.filter(s => s.k === 'f' || (s.k === 'c' && s.v <= WIN.wsC)), L = front.filter(s => s.m < 0).sort((a, b) => (b.k === 'c' ? 1 + b.v : b.v) - (a.k === 'c' ? 1 + a.v : a.v)), Rr = front.filter(s => s.m > 0).sort((a, b) => (a.k === 'c' ? 1 + a.v : a.v) - (b.k === 'c' ? 1 + b.v : b.v)), line = [...L, ...Rr], rowsW = ROWS.filter(y => y >= WIN.ws0 && y <= WIN.ws1), rowsS = ROWS.filter(y => y >= WIN.sw0 && y <= WIN.sw1);
  reveal(line.map(s => [s, WIN.ws1]), K.deep); reveal(line.map(s => [s, WIN.ws0]), K.deep); for (const s of [line[0], line[line.length - 1]]) reveal(rowsW.map(y => [s, y]), K.deep);
  for (const m of [-1, 1]) { const sd = STATIONS.filter(s => s.k === 's' && s.m === m && s.v >= WIN.zA && s.v <= WIN.zB).sort((a, b) => a.v - b.v); for (const y of [WIN.sw0, WIN.sw1]) reveal(sd.map(s => [s, y]), K.deep); for (const s of [sd[0], sd[sd.length - 1]]) reveal(rowsS.map(y => [s, y]), K.deep); }

  // ---- торпедо
  const nx = hi ? 72 : 40, rows = []; for (let i = 0; i <= nx; i++) { const x = -1.19 + 2.38 * i / nx; rows.push(dashProfile(x).map(([z, y]) => [x, y, z])); }
  const g = gridGeometry(rows, (i, j) => (j < 7 ? K.soft : j < 9 ? K.deep : j < 11 ? K.tan : K.deep)); kit.add('trim', g, 0xffffff);
  // передня стінка торпедо: знадвору крізь лобове скло не видно порожнечі під панеллю
  { const r = []; for (let i = 0; i <= 24; i++) { const x = -1.17 + 2.34 * i / 24, [z, y] = dashProfile(x)[0]; r.push([[x, 1.66, z + 0.03], [x, y + 0.004, z + 0.012]]); } kit.add('plast', gridGeometry(r, () => K.deep), 0xffffff); }
  const along = (x0, x1, j, dy, dz, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const x = x0 + (x1 - x0) * i / n, p = dashProfile(x); return [x, p[j][1] + dy, p[j][0] + dz]; });
  for (const d of [0, 0.011]) stitches(kit, along(-1.12, 1.12, 3, 0.0042 + d * 0.02, d - 0.004, 80));
  binnacle(kit, DX); dashDetails(kit, dashProfile, along);
  // центральна консоль: поворот до водія
  const yaw = -0.50, cPos = new THREE.Vector3(0.04, 2.01, -4.26), CM = new THREE.Matrix4().compose(cPos, new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.24, yaw, 0, 'YXZ')), new THREE.Vector3(1, 1, 1)); console_(kit, CM);
  // дрібниці: папка з накладною, ручка, рація
  kit.rbox('plast', 0x4a3524, 0.235, 0.006, 0.32, 0.002, 0.80, 2.022, -4.70, { rot: [0.03, 0.18, 0] }); kit.rbox('satin', K.satin, 0.09, 0.012, 0.03, 0.003, 0.825, 2.036, -4.84, { rot: [0.03, 0.18, 0] }); kit.cyl('gloss', 0x1d3f8f, 0.0042, 0.14, 'x', 0.79, 2.034, -4.60, { rot: [0, 0.7, 0], seg: 8 });
  let handle = null; for (const m of [-1, 1]) { const p = pillar(kit, m); if (m < 0) handle = p; door(kit, m); } ceiling(kit);
  shade(kit, 0.13, 0.13, 0.50, 2.0535, -4.56); shade(kit, 0.31, 0.40, 0.80, 2.0215, -4.70, 0.18); shade(kit, 0.10, 0.08, 0.40, 2.0540, -4.63); shade(kit, 0.62, 0.16, DX, 1.9490, -4.53); shade(kit, 0.46, 0.16, 0.0, 2.0520, -4.42, yaw);
  // сидіння, ліжко, підлога
  for (const m of [-1, 1]) { const x = m * 0.58; kit.rbox('trim', K.seat, 0.52, 0.16, 0.52, 0.06, x, 1.78, -3.62, { seg: 3 }); kit.rbox('trim', K.seat, 0.50, 0.72, 0.15, 0.06, x, 2.16, -3.26, { rot: [-0.13, 0, 0], seg: 3 }); kit.rbox('trim', K.seat, 0.28, 0.2, 0.11, 0.045, x, 2.62, -3.19, { rot: [-0.08, 0, 0], seg: 3 }); for (const s of [-1, 1]) kit.rbox('trim', 0x5b4a3a, 0.07, 0.6, 0.2, 0.03, x + s * 0.22, 2.12, -3.25, { rot: [-0.13, 0, 0], seg: 2 }); kit.rbox('plast', K.deep, 0.4, 0.28, 0.42, 0.03, x, 1.58, -3.6); }
  kit.box('plast', K.deep, 2.3, 0.03, 2.1, 0, 1.46, -3.9); kit.rbox('trim', 0x57504a, 2.2, 0.12, 0.3, 0.04, 0, 2.02, -3.0, { seg: 2 });
  column(kit, new THREE.Matrix4().compose(WHEEL, new THREE.Quaternion().setFromEuler(new THREE.Euler(TILT, 0, 0)), new THREE.Vector3(1, 1, 1)));
  const fixed = kit.build(group, M, { cast: [] }); fixed.glow.receiveShadow = false; fixed.shade.renderOrder = 1;

  // ---- папір накладної
  const paper = canvasTexture(256, 360, (c, w, h) => { c.fillStyle = '#f2efe4'; c.fillRect(0, 0, w, h); c.fillStyle = '#222'; c.font = 'bold 15px Arial'; c.textAlign = 'center'; c.fillText('ТОВАРНО-ТРАНСПОРТНА', w / 2, 30); c.fillText('НАКЛАДНА', w / 2, 48); c.strokeStyle = '#555'; c.lineWidth = 1; for (let i = 0; i < 11; i++) { c.strokeRect(18, 66 + i * 21, w - 36, 21); c.fillStyle = '#3a3f55'; c.fillRect(24, 74 + i * 21, 30 + (i * 53) % 110, 4); c.fillRect(170, 74 + i * 21, 20 + (i * 31) % 36, 4); } c.strokeStyle = '#2342a0'; c.lineWidth = 2; c.beginPath(); c.moveTo(140, 325); c.bezierCurveTo(160, 300, 170, 345, 190, 318); c.bezierCurveTo(200, 305, 205, 335, 228, 315); c.stroke(); c.strokeStyle = 'rgba(50,70,170,.6)'; c.beginPath(); c.arc(70, 322, 24, 0, 7); c.stroke(); }, { srgb: true, repeat: false });
  M.paper = mats.all.cabin_paper = inside.room(new THREE.MeshStandardMaterial({ map: paper, roughness: 0.9 }), 'P'); const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.205, 0.285).rotateX(-PI / 2), M.paper); sheet.position.set(0.80, 2.0275, -4.695); sheet.rotation.set(0.03, 0.18, 0); sheet.receiveShadow = true; group.add(sheet);
  const keep = createKeepsakes({ group, M, lite: !hi, handle });   // після M.paper: кораблик складено з тієї самої накладної

  // ---- екрани
  const screen = (w, h, W, H) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t })); group.add(m); return { c: c.getContext('2d'), t, m, W, H }; };
  const cl = screen(0.50, 0.1875, 1024, 384), nv = screen(0.297, 0.192, 512, 330); cl.m.position.set(DX, 2.063, -4.638); cl.m.rotation.x = -0.34; nv.m.applyMatrix4(new THREE.Matrix4().makeTranslation(0, 0.045, 0.0112).premultiply(CM));
  const nav = createNav(world);

  // ---- кермо
  const wheel = new THREE.Group(), spin = new THREE.Group(); wheel.position.copy(WHEEL); wheel.rotation.x = TILT; wheel.add(spin); group.add(wheel);
  steeringGeometry(kit, RIM, GRIP);
  kit.build(spin, M, { cast: hi ? ['trim', 'rim'] : [] });

  // ---- руки
  const hands = createHands({ group, wheel, mats: M, quality, RIM, R: GRIP, DX });
  // водій видно лише ззовні
  const man = hi ? createPerson({ kind: 'driver', quality, light: 1.8 }) : null, driver = new THREE.Group(); let eyewear = null; group.add(driver);
  if (man) {
    sit(man, { lean: -0.05 }); man.setArms(false); man.mesh.position.set(DX, 0.735, -3.475); man.mesh.castShadow = false; driver.add(man.mesh); eyewear = wearGlasses(man);
    // пройма куртки: рукави дає hands.js, вони починаються трохи попереду плеча, тож отвір закриває підкладка
    for (const m of [-1, 1]) kit.add('cloth', new THREE.CapsuleGeometry(0.074, 0.17, 5, 20).rotateX(-0.30).rotateZ(m * 0.10), 0x26344c, { at: [DX + m * 0.178, 2.075, -3.515] }); kit.build(driver, M, { cast: [] });
  }

  // ---- дзеркала й монітор правого боку
  let monitor = null; const mirrors = createMirrors({ quality, cab }), mirrorMeshes = [];
  for (const m of [-1, 1]) for (const [y, h, wide] of [[2.43, 0.47, 0], [2.045, 0.2, 1]]) {
    const o = wide ? { k: 0.62, v0: 0.42 } : {}, q = mirrors ? mirrors.surface(m < 0 ? 0 : 1, 0.2, h, o) : new THREE.Mesh(new THREE.PlaneGeometry(0.2, h), mats.metal); q.position.set(m * (1.49 - Math.sin(MIRROR_YAW) * 0.0815), y, MIRROR_Z + Math.cos(MIRROR_YAW) * 0.0815); q.rotation.y = -m * MIRROR_YAW; cab.add(q); mirrorMeshes.push(q);
  }
  if (mirrors) { kit.rbox('gloss', 0x0a0b0c, 0.172, 0.118, 0.014, 0.006, 0, 0, -0.009, { seg: 2 }); kit.rbox('plast', K.deep, 0.02, 0.06, 0.02, 0.005, 0, -0.075, -0.014); const mon = new THREE.Group(); kit.build(mon, M, { cast: [] }); const s = mirrors.surface(1, 0.158, 0.103, { k: 0.40, v0: 0.46 }); mon.add(s); mon.position.set(0.40, 2.165, -4.62); mon.rotation.set(-0.16, -0.62, 0, 'YXZ'); group.add(mon); monitor = mon; }

  // ---- двірники й краплі
  const wipers = [], glassRows = ROWS.filter(y => y >= WIN.ws0 && y <= WIN.ws1); for (const x of [-0.92, 0.10]) { const w = new THREE.Group(); kit.tube('plast', K.deep, [[0, 0, 0], [0.45, 0, -0.012], [0.86, 0, 0]], 0.007, { n: 12, seg: 5 }); kit.box('plast', 0x0a0a0a, 0.78, 0.014, 0.01, 0.56, 0, 0.008); kit.build(w, M, { cast: [] }); const c = x / 1.25; w.position.set(x, 1.78, -5.155 + 0.085 * c * c + (Math.abs(x) > 0.9 ? 0.03 : 0)); w.rotation.order = 'YXZ'; cab.add(w); wipers.push(w); }
  const wg = loft(glassRows, STATIONS, { cls: (i, j) => { const a = STATIONS[i], b = STATIONS[(i + 1) % STATIONS.length], f = s => s.k === 'f' || (s.k === 'c' && s.v <= WIN.wsC + 1e-6); return f(a) && f(b) ? 'ws' : null; } }).ws, wp = wg.attributes.position, uv = new Float32Array(wp.count * 2); for (let i = 0; i < wp.count; i++) { uv[i * 2] = wp.getX(i); uv[i * 2 + 1] = wp.getY(i) - 1.78; } wg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const rainU = { uT: { value: 0 }, uRain: { value: 0 }, uWipe: { value: 1 }, uNight: { value: 0 }, uSky: { value: new THREE.Color(0.7, 0.78, 0.86) } }, rain = new THREE.Mesh(wg, new THREE.ShaderMaterial({ uniforms: rainU, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: RAIN_FRAG })); rain.visible = false; rain.renderOrder = 5; cab.add(rain); const screenGlass = createWindscreen({ cab, quality });

  let drawT = 9, navT = 9, first = 2, wipe = 0, odo = 0, shake = 0; const data = { speed: 0, rpm: 0, gear: 1, fuel: 1, damage: 0, stress: 0, massKg: 0, air: 1, limit: 0, blink: 0, lights: false, handbrake: false, night: false, odo: 0, hours: NaN, loaded: false };
  // світло приладів рахуємо в системі кабіни: кермо й руки мають власні матриці
  const own = new Set(Object.values(M)); group.traverse(o => { if (o.isMesh && own.has(o.material)) o.onBeforeRender = () => { inside.U.cab.value.copy(group.matrixWorld).invert(); }; });
  let turn0 = 0; hands.update(0, 0, 0);
  return {
    group, nav, mirrorMeshes,
    update(p, sim, st, dt, ctx) {
      const seen = ctx.camera === 'cabin', over = ctx.camera === 'hood'; if (seen) keep.update(dt, sim.ay, -sim.ax); group.visible = seen || (hi && !over); driver.visible = !seen; nav.update(dt, st); odo += Math.abs(st.speed) * dt / 1000; mirrors?.update(seen);
      const turn = p.delta * TURNS; spin.rotation.z = turn; if (group.visible) hands.update(dt, turn, Math.max(-0.5, Math.min(0.5, turn - turn0))); turn0 = turn;
      // аркуш і монітор тремтять від двигуна
      shake += dt * sim.rpm / 60 * 0.5 * PI * 2; { const e = sim.rpm > 50 ? Math.sin(shake * 2) * 0.0016 : 0; sheet.rotation.x = 0.03 + e; if (monitor) monitor.rotation.z = e * 1.5; }
      // дощ і двірники
      const wet = Math.max(ctx.wetness, (ctx.snow ?? 0) * 0.3); /* сніг тане на теплому склі */ rain.visible = wet > 0.04 && !over; screenGlass?.update(scene, seen, ctx, dt); const run = wet > 0.12; if (run) wipe += dt; const ph = run ? (wipe % 1.45) / 1.45 : 0, ang = ph < 0.5 ? ph * 2 : 2 - ph * 2; for (const w of wipers) { w.rotation.z = 2.75 * (1 - ang) + 0; w.rotation.x = 0.11; } if (!run) for (const w of wipers) w.rotation.z = 0.27; for (const w of wipers) w.visible = !over; rainU.uT.value = wipe; rainU.uRain.value = Math.min(1, wet * 1.15); rainU.uWipe.value = run ? 1 : 0; rainU.uNight.value = ctx.night ? 1 : 0; rainU.uSky.value.setRGB(...(ctx.night ? [0.05, 0.07, 0.1] : [0.62, 0.7, 0.78]));
      // прилади
      glowU.value += ((ctx.night ? 1 : 0) - glowU.value) * Math.min(1, dt * 3); M.glow.color.setRGB(...(ctx.night ? [1.5, 0.75, 0.28] : [0.62, 0.62, 0.6])); M.icon.color.copy(M.glow.color); const lum = ctx.night ? 0.62 : 1.25; cl.m.material.color.setScalar(lum); nv.m.material.color.setScalar(lum * 0.92);
      drawT += dt; navT += dt; if (seen || first > 0) {
        if (drawT > (hi ? 0.04 : 0.09)) { drawT = 0; Object.assign(data, { speed: st.speed, rpm: st.rpm, gear: st.gear, fuel: st.fuel, damage: st.damage, stress: st.cargoStress, massKg: st.massKg, air: 1 - sim.pressure * 0.18, brakeT: sim.brakeT, limit: nav.limit, blink: ctx.blink, lights: st.lights, handbrake: !!sim.handbrake, cruise: st.cruiseKmh, night: ctx.night, odo, hours: ctx.hours, loaded: sim.cargoKg > 0 }); drawCluster(cl.c, cl.W, cl.H, data, ctx.lang); cl.t.needsUpdate = true; first--; }
        if (navT > (hi ? 0.066 : 0.2)) { navT = 0; drawNav(nv.c, nv.W, nv.H, nav, st, data, ctx.lang); nv.t.needsUpdate = true; }
      }
    },
    /** Поверхня лобового скла: на ній малюємо тріщину */
    windscreen: wg, setKeepsakes: o => keep.set(o),
    dispose() { eyewear?.dispose(); man?.dispose(); mirrors?.dispose(); inside.dispose(); hands.dispose(); screenGlass?.dispose(); for (const s of [cl, nv]) { s.t.dispose(); s.m.material.dispose(); } paper.dispose(); rain.material.dispose(); }
  };
}
