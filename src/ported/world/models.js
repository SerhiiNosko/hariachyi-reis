// Процедурні low-poly моделі будівель слободи. Без зовнішніх файлів — усе будується кодом.
import * as THREE from 'three';

const mats = {};
export function M(key, color, opts = {}) {
  if (!mats[key]) mats[key] = new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, flatShading: true, ...opts });
  return mats[key];
}
export const PAL = {
  stone: 0x9a9184, stoneDark: 0x6f675d, plaster: 0xe8dfcf, timber: 0x6b4a30, timberDark: 0x4a3322,
  roofRed: 0x9c3b26, roofDark: 0x4d4a47, roofThatch: 0xb08a4a, iron: 0x3d4145, steel: 0x8c949b, coal: 0x1f1f21,
  brick: 0xa0533a, glowWin: 0xffb050
};

export function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y + h / 2, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}
export function cyl(rt, rb, h, mat, x = 0, y = 0, z = 0, seg = 10) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y + h / 2, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}
/** Двосхилий дах */
export function gable(w, d, h, mat, y, overhang = 0.4) {
  const W = w / 2 + overhang, D = d + overhang * 2;
  const shape = new THREE.Shape([new THREE.Vector2(-W, 0), new THREE.Vector2(W, 0), new THREE.Vector2(0, h)]);
  const g = new THREE.ExtrudeGeometry(shape, { depth: D, bevelEnabled: false });
  g.translate(0, 0, -D / 2);
  const m = new THREE.Mesh(g, mat); m.position.y = y; m.castShadow = true; m.receiveShadow = true;
  return m;
}
export function windows(group, w, d, y, n, side = 'both', mat = M('win', PAL.glowWin, { emissive: PAL.glowWin, emissiveIntensity: 0 })) {
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (w / (n + 1)) * (i + 1);
    if (side !== 'back') { const win = box(0.6, 0.8, 0.08, mat, x, y, d / 2 + 0.02); win.castShadow = false; group.add(win); }
    if (side !== 'front') { const win = box(0.6, 0.8, 0.08, mat, x, y, -d / 2 - 0.02); win.castShadow = false; group.add(win); }
  }
}

export function makeHall() {
  const g = new THREE.Group();
  g.add(box(8, 0.5, 6, M('stoneDark', PAL.stoneDark)));
  g.add(box(7, 3.6, 5, M('plaster', PAL.plaster), 0, 0.5));
  g.add(gable(7, 5, 2.6, M('roofRed', PAL.roofRed), 4.1));
  g.add(box(2.2, 2.2, 2.2, M('plaster', PAL.plaster), 0, 4.1, 0));
  const spire = new THREE.Mesh(new THREE.ConeGeometry(1.6, 2.6, 4), M('roofDark', PAL.roofDark));
  spire.position.set(0, 7.6, 0); spire.rotation.y = Math.PI / 4; spire.castShadow = true; g.add(spire);
  const clock = new THREE.Mesh(new THREE.CircleGeometry(0.6, 16), M('clock', 0xf4efe6)); clock.position.set(0, 5.3, 1.12); g.add(clock);
  g.add(box(1.4, 2.2, 0.2, M('timberDark', PAL.timberDark), 0, 0.5, 2.55));
  windows(g, 7, 5, 2.1, 3);
  // прапор
  g.add(cyl(0.06, 0.06, 3, M('iron', PAL.iron), 3.2, 4.1, 2));
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.8, 6, 1), M('flag', 0x2f6fb0, { side: THREE.DoubleSide }));
  flag.position.set(3.9, 6.6, 2); g.add(flag); g.userData.flag = flag;
  g.userData.chimney = null;
  return g;
}

export function makeStore() {
  const g = new THREE.Group();
  g.add(box(9, 0.3, 6, M('stoneDark', PAL.stoneDark)));
  g.add(box(8, 3, 5, M('timber', PAL.timber), 0, 0.3));
  g.add(gable(8, 5, 2, M('roofThatch', PAL.roofThatch), 3.3, 0.5));
  g.add(box(2.6, 2.4, 0.2, M('timberDark', PAL.timberDark), 0, 0.3, 2.55));
  // штабелі прутків і купа вугілля
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4 - i; j++) {
    const bar = cyl(0.18, 0.18, 3.2, M('steel', PAL.steel, { metalness: 0.6, roughness: 0.45 }), 0, 0, 0, 8);
    bar.rotation.z = Math.PI / 2; bar.position.set(-2.4, 0.5 + i * 0.32, 3.6 + (j - (3 - i) / 2) * 0.38); g.add(bar);
  }
  const heap = new THREE.Mesh(new THREE.ConeGeometry(1.3, 1.1, 7), M('coal', PAL.coal, { roughness: 0.6 }));
  heap.position.set(2.8, 0.55, 3.8); heap.castShadow = true; g.add(heap);
  return g;
}

export function makeForge() {
  const g = new THREE.Group();
  g.add(box(9, 0.4, 7, M('stoneDark', PAL.stoneDark)));
  g.add(box(8, 3.2, 6, M('stone', PAL.stone), 0, 0.4));
  g.add(gable(8, 6, 2.4, M('roofDark', PAL.roofDark), 3.6));
  // димар
  g.add(box(1.2, 5.5, 1.2, M('brick', PAL.brick), 2.6, 3, -1.2));
  g.userData.chimney = new THREE.Vector3(2.6, 9, -1.2);
  // відкриті ворота з жаром
  const fire = M('fire', 0xff6a10, { emissive: 0xff5a00, emissiveIntensity: 1.4 });
  g.add(box(2.6, 2.4, 0.1, M('black', 0x120c08), -1, 0.4, 3.02));
  const ember = box(1.6, 0.7, 0.1, fire, -1, 0.5, 3.06); ember.castShadow = false; g.add(ember);
  g.userData.ember = ember;
  // ковадло і прес під навісом
  const shed = box(3.4, 0.18, 3.2, M('timber', PAL.timber), -5.2, 3, 1.3); g.add(shed);
  [[-6.7, 0], [-3.7, 0], [-6.7, 2.6], [-3.7, 2.6]].forEach(([x, z]) => g.add(box(0.2, 3, 0.2, M('timberDark', PAL.timberDark), x, 0.0, z)));
  g.add(box(1.6, 0.5, 1.2, M('iron', PAL.iron, { metalness: 0.5, roughness: 0.5 }), -5.2, 0.4, 1.3));
  [-5.9, -4.5].forEach(x => g.add(cyl(0.12, 0.12, 2.3, M('steel', PAL.steel), x, 0.9, 1.3, 8)));
  g.add(box(1.9, 0.35, 0.6, M('iron', PAL.iron), -5.2, 3.0 - 0.18 - 0.35, 1.3));
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.09, 6, 18), M('iron', PAL.iron));
  wheel.rotation.x = Math.PI / 2; wheel.position.set(-5.2, 3.35, 1.3); g.add(wheel); g.userData.wheel = wheel;
  windows(g, 8, 6, 1.9, 2, 'back');
  g.userData.light = { pos: new THREE.Vector3(-1, 1.4, 3.8), color: 0xff7a2a };
  return g;
}

export function makeCoalYard() {
  const g = new THREE.Group();
  g.add(box(8, 0.2, 7, M('dirt', 0x4e443a)));
  [[-2, 1, 1.6], [1.5, -1, 1.9], [2.4, 2, 1.2]].forEach(([x, z, r]) => {
    const heap = new THREE.Mesh(new THREE.ConeGeometry(r, r * 0.85, 8), M('coal', PAL.coal, { roughness: 0.6 }));
    heap.position.set(x, 0.2 + r * 0.42, z); heap.castShadow = true; heap.receiveShadow = true; g.add(heap);
  });
  // копер (надшахтна вежа)
  [[-3, -2.5], [-1.5, -2.5]].forEach(([x, z]) => {
    const leg = box(0.22, 5.4, 0.22, M('timberDark', PAL.timberDark), x, 0.2, z); leg.rotation.z = (x < -2 ? 0.12 : -0.12); g.add(leg);
  });
  g.add(box(2.2, 0.25, 0.4, M('timber', PAL.timber), -2.25, 5.4, -2.5));
  const pulley = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.07, 6, 16), M('iron', PAL.iron)); pulley.position.set(-2.25, 5.9, -2.5); g.add(pulley);
  g.userData.wheel = pulley; g.userData.wheelAxis = 'z';
  const cart = box(1, 0.6, 0.7, M('iron', PAL.iron), 0, 0.3, -1.2); g.add(cart);
  return g;
}

export function makeWireShop() {
  const g = new THREE.Group();
  g.add(box(12, 0.3, 6, M('stoneDark', PAL.stoneDark)));
  g.add(box(11, 3, 5, M('brick', PAL.brick), 0, 0.3));
  g.add(gable(11, 5, 1.8, M('roofDark', PAL.roofDark), 3.3));
  g.add(box(0.9, 4.5, 0.9, M('brick', PAL.brick), -4.2, 3, 1));
  g.userData.chimney = new THREE.Vector3(-4.2, 7.6, 1);
  windows(g, 11, 5, 1.6, 4);
  // бухти дроту біля входу
  for (let i = 0; i < 3; i++) {
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.22, 8, 18), M('wire', 0x9aa3aa, { metalness: 0.7, roughness: 0.35 }));
    coil.position.set(2 + i * 1.3, 0.55, 3.4); coil.castShadow = true; g.add(coil);
  }
  const drum = cyl(0.9, 0.9, 1.2, M('iron', PAL.iron), -2, 0.3, 3.4, 14); drum.rotation.x = Math.PI / 2; drum.position.y = 1.2; g.add(drum);
  g.userData.wheel = drum; g.userData.wheelAxis = 'y';
  return g;
}

/** Силует будівлі «у наступній версії» — риштування */
export function makeScaffold(w = 9, d = 6) {
  const g = new THREE.Group();
  g.add(box(w, 0.3, d, M('stoneDark', PAL.stoneDark)));
  const mat = M('scaff', 0x8b6b47);
  for (let i = 0; i <= 3; i++) for (const z of [-d / 2 + 0.4, d / 2 - 0.4]) g.add(box(0.15, 4, 0.15, mat, -w / 2 + 0.4 + i * (w - 0.8) / 3, 0.3, z));
  for (const y of [1.6, 3.2]) for (const z of [-d / 2 + 0.4, d / 2 - 0.4]) g.add(box(w - 0.6, 0.12, 0.12, mat, 0, y, z));
  return g;
}

export function makePlot() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.4, 0.2, 8), M('plot', 0x8a7f6c));
  base.position.y = 0.1; base.receiveShadow = true; g.add(base);
  [[-3, -2.5], [3, -2.5], [-3, 2.5], [3, 2.5]].forEach(([x, z]) => {
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.1, 5), M('timber', PAL.timber)); peg.position.set(x, 0.55, z); g.add(peg);
  });
  return g;
}

export const MAKERS = { hall: makeHall, store: makeStore, forge: makeForge, coal: makeCoalYard, wire: makeWireShop,
  stamp: () => makeScaffold(10, 7), roll: () => makeScaffold(13, 6), extrude: () => makeScaffold(10, 6) };

export function makeWorker(color) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.6, 3, 6), M('w' + color, color));
  body.position.y = 0.75; body.castShadow = true; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), M('skin', 0xe0b28c)); head.position.y = 1.45; head.castShadow = true; g.add(head);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.12, 8), M('cap', 0x3a3530)); cap.position.y = 1.62; g.add(cap);
  const load = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.25, 0.3), M('steel', PAL.steel)); load.position.set(0, 1.0, 0.35); load.visible = false; g.add(load);
  g.userData.load = load;
  return g;
}

// ---------- продукція і доставка ----------
const PS = 8; // продукцію показуємо у 8 разів більшою, ніж у мм→м, щоб її було видно на мапі
function productMesh(prod) {
  const steel = M('prodSteel', 0x9aa1a8, { metalness: 0.7, roughness: 0.35 });
  const s = prod || { shape: 'disc', d: 50, h: 20 };
  let geo;
  if (s.shape === 'coil') geo = new THREE.TorusGeometry(0.32, 0.12, 8, 16);
  else if (s.shape === 'cup') geo = new THREE.CylinderGeometry(Math.max(0.12, s.d / 1000 * PS / 2), Math.max(0.12, s.d / 1000 * PS / 2), Math.max(0.1, s.h / 1000 * PS), 14, 1, true);
  else if (s.shape === 'sheet') geo = new THREE.BoxGeometry(0.9, 0.04, 0.6);
  else if (s.shape === 'profile') geo = new THREE.CylinderGeometry(0.05, 0.05, 1.8, 8);
  else geo = new THREE.CylinderGeometry(Math.max(0.12, s.d / 1000 * PS / 2), Math.max(0.12, s.d / 1000 * PS / 2), Math.max(0.05, s.h / 1000 * PS), 16);
  const m = new THREE.Mesh(geo, steel); m.castShadow = true;
  if (s.shape === 'coil') m.rotation.x = Math.PI / 2;
  if (s.shape === 'profile') m.rotation.z = Math.PI / 2;
  return { m, geo, s };
}

/** Штабель готових виробів біля майстерні: n штук (або кілограмів, показаних бухтами/пачками) */
export function makeProductStack(prod, n) {
  const g = new THREE.Group();
  const pallet = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.15, 1.8), M('timber', PAL.timber)); pallet.position.y = 0.07; pallet.receiveShadow = true; g.add(pallet);
  const { m, geo, s } = productMesh(prod);
  const count = s.shape === 'disc' || s.shape === 'cup' ? n : Math.ceil(n / 3);
  const per = 3, h = geo.parameters?.height ?? 0.12;
  for (let i = 0; i < count; i++) {
    const c = m.clone();
    const col = i % (per * 2), layer = Math.floor(i / (per * 2));
    if (s.shape === 'disc' || s.shape === 'cup') c.position.set(-0.75 + (col % per) * 0.75, 0.15 + h / 2 + layer * h, -0.4 + Math.floor(col / per) * 0.8);
    else if (s.shape === 'coil') c.position.set(-0.7 + (i % 3) * 0.7, 0.3 + Math.floor(i / 3) * 0.26, 0);
    else if (s.shape === 'sheet') c.position.set(0, 0.17 + i * 0.045, 0);
    else c.position.set(0, 0.2 + Math.floor(i / 6) * 0.1, -0.5 + (i % 6) * 0.2);
    g.add(c);
  }
  return g;
}

export function makeCart(prod) {
  const g = new THREE.Group();
  const wood = M('timber', PAL.timber), dark = M('timberDark', PAL.timberDark);
  const bed = box(1.4, 0.25, 2.4, wood, 0, 0.6, 0); g.add(bed);
  g.add(box(0.08, 0.35, 2.4, dark, -0.68, 0.85, 0), box(0.08, 0.35, 2.4, dark, 0.68, 0.85, 0));
  g.userData.wheels = [];
  for (const [x, z] of [[-0.8, -0.7], [0.8, -0.7], [-0.8, 0.7], [0.8, 0.7]]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 12), dark); w.rotation.z = Math.PI / 2; w.position.set(x, 0.42, z); w.castShadow = true;
    g.add(w); g.userData.wheels.push(w);
  }
  // кінь
  const horse = M('horse', 0x6a4630);
  g.add(box(0.5, 0.6, 1.4, horse, 0, 0.9, 2.3));
  [[-0.17, 1.8], [0.17, 1.8], [-0.17, 2.8], [0.17, 2.8]].forEach(([x, z]) => g.add(box(0.12, 0.9, 0.12, horse, x, 0, z)));
  const neck = box(0.3, 0.7, 0.3, horse, 0, 1.3, 2.95); neck.rotation.x = 0.5; g.add(neck);
  g.add(box(0.28, 0.28, 0.6, horse, 0, 1.75, 3.25));
  g.add(box(0.06, 0.06, 1.5, dark, -0.35, 0.85, 1.6), box(0.06, 0.06, 1.5, dark, 0.35, 0.85, 1.6));
  // візник
  const driver = makeWorker(0x5a6b3e); driver.scale.setScalar(0.85); driver.position.set(0, 0.85, 0.9); g.add(driver);
  // вантаж
  const load = makeProductStack(prod, 9); load.scale.setScalar(0.5); load.position.set(0, 0.73, -0.4); g.add(load);
  return g;
}
