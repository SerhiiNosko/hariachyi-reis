// Спільна споруда нових цехів: світлий каркасний корпус із сандвіч-панелей. Кожен цех задає розміри, колір смуги, прохід і свій реквізит.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Batch, box, cyl, cylC, canvasTexture, noiseTile } from '../build.js';

const cl = v => Math.min(1, Math.max(0, v));
/** o: { hw, z0, z1, eave, accent – колір смуги на стінах, lane:[x0, x1] – прохід, laneZ – де він починається (типово від дальньої стіни), props(batch, detail) } */
export function createShed(scene, kit, quality, o) {
  const { hw, z0, z1, eave = 6, accent = 0x2a6f9e, lane = [0, 2.6], laneZ = z0 } = o, len = z1 - z0, zc = (z0 + z1) / 2, group = new THREE.Group(), own = [], keep = x => { own.push(x); return x; }, M4 = new THREE.Matrix4(); scene.add(group);
  const rep = t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; return keep(t); }, S = quality.id === 'low' ? 512 : 1024;

  // ---- підлога: сірий наливний полімер, трохи витертий ----
  const a = noiseTile(256, 4, 5, 21), b = noiseTile(256, 32, 3, 9), px = (n, x, y) => n[(y * 256 / S | 0) * 256 + (x * 256 / S | 0)];
  const paint = (f, srgb) => { const t = canvasTexture(S, S, (x, w, h) => { const im = x.createImageData(w, h); for (let i = 0; i < w * h; i++) { const v = f(i % w, i / w | 0); for (let c = 0; c < 3; c++) im.data[i * 4 + c] = 255 * cl(v[c]); im.data[i * 4 + 3] = 255; } x.putImageData(im, 0, 0); }); if (!srgb) t.colorSpace = THREE.NoColorSpace; t.repeat.set(hw * 2 / 5, len / 5); return rep(t); };
  const joint = (x, y) => (Math.min(x, S - x, y, S - y) < S / 420 ? 1 : 0), fm = paint((x, y) => { const k = (0.36 + 0.07 * (px(a, x, y) - 0.5) + 0.03 * (px(b, x, y) - 0.5)) * (1 - 0.4 * joint(x, y)); return [k * 0.98, k, k * 1.01]; }, true), fr = paint((x, y) => [0, 0.42 + 0.35 * (px(a, x, y) - 0.4) + 0.14 * px(b, x, y), 0]);
  const floor = new THREE.Mesh(keep(new THREE.PlaneGeometry(hw * 2, len)), keep(new THREE.MeshStandardMaterial({ map: fm, roughnessMap: fr, roughness: 1, metalness: 0 }))); floor.rotation.x = -Math.PI / 2; floor.position.z = zc; floor.receiveShadow = true; group.add(floor);
  const flat = (x, z, w, d, y) => { const g = new THREE.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2); g.translate(x, y, z); return g; }, tint = (g, c) => { const k = new THREE.Color(c), n = g.attributes.position.count, q = new Float32Array(n * 3); for (let i = 0; i < n; i++) q.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(q, 3)); return g; };
  const ll = z1 - laneZ - 0.6, lz = (z1 + laneZ) / 2, marks = [tint(flat((lane[0] + lane[1]) / 2, lz, lane[1] - lane[0], ll, 0.002), 0x3f6b58)]; for (const x of lane) marks.push(tint(flat(x, lz, 0.09, ll, 0.004), 0xe2ab09)); for (let i = 0; i < 7; i++) marks.push(tint(flat(-2.1 + i * 0.7, z1 - 1.1, 0.36, 1.3, 0.005), 0xe8e8e0));
  const lines = new THREE.Mesh(keep(mergeGeometries(marks)), keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughnessMap: fr, roughness: 0.95, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2 }))); lines.receiveShadow = true; group.add(lines); marks.forEach(g => g.dispose());

  // ---- стіни: панелі з вертикальним рифленням, смуга кольору цеху ----
  const rib = canvasTexture(256, 64, (x, w, h) => { for (let i = 0; i < 8; i++) { const g = x.createLinearGradient(i * 32, 0, i * 32 + 32, 0); g.addColorStop(0, '#dfe3e3'); g.addColorStop(0.42, '#eef1f0'); g.addColorStop(0.46, '#a9b0b1'); g.addColorStop(0.54, '#c9cfcf'); g.addColorStop(0.6, '#e6eae9'); g.addColorStop(1, '#dfe3e3'); x.fillStyle = g; x.fillRect(i * 32, 0, 32, h); } }); rep(rib);
  const wallM = keep(new THREE.MeshStandardMaterial({ map: rib, vertexColors: true, roughness: 0.6, metalness: 0.05 })), parts = [], ac = new THREE.Color(accent), white = new THREE.Color(0xc4c9c8), dado = new THREE.Color(0x7f8c90), col = new THREE.Color();
  const wall = (w, y0, y1, x, z, ry) => { const cuts = [y0, ...[0.12, 1.2, 1.201, 2.2, 2.201, 2.5, 2.501, 3.9].filter(v => v > y0 && v < y1), y1], nx = Math.max(1, Math.round(w / 2)), g = new THREE.PlaneGeometry(w, y1 - y0, nx, cuts.length - 1), P = g.attributes.position, u = g.attributes.uv, q = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const v = cuts[cuts.length - 1 - (i / (nx + 1) | 0)]; P.setY(i, v); u.setXY(i, P.getX(i) / 1.6, v); col.copy(v <= 1.2 ? dado : v > 2.2 && v <= 2.5 ? ac : white).multiplyScalar(0.8 + 0.2 * Math.min(1, v / 0.5)); q.set([col.r, col.g, col.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(q, 3)); g.applyMatrix4(M4.makeRotationY(ry).setPosition(x, 0, z)); parts.push(g); };
  wall(len, 0, 3.4, -hw, zc, Math.PI / 2); wall(len, 0, 3.4, hw, zc, -Math.PI / 2); for (const s of [-1, 1]) wall(len, 4.9, eave, s * hw, zc, -s * Math.PI / 2); wall(hw * 2, 0, eave, 0, z0, 0); wall(hw - 2.4, 0, eave, -(hw + 2.4) / 2, z1, Math.PI); wall(hw - 2.4, 0, eave, (hw + 2.4) / 2, z1, Math.PI); wall(4.8, 4, eave, 0, z1, Math.PI);
  const walls = new THREE.Mesh(keep(mergeGeometries(parts)), wallM); walls.receiveShadow = true; group.add(walls); parts.forEach(g => g.dispose());
  // стрічкове скління
  const sky = keep(canvasTexture(512, 128, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#cfe2ee'); g.addColorStop(1, '#eef3f2'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = '#eceff0'; for (let i = 0; i <= 4; i++) x.fillRect(i * 128 - 4, 0, 8, h); x.fillRect(0, 0, w, 6); x.fillRect(0, h - 6, w, 6); })); sky.wrapS = THREE.RepeatWrapping; sky.repeat.x = len / 6;
  const gl = [-1, 1].map(s => new THREE.PlaneGeometry(len, 1.5).rotateY(-s * Math.PI / 2).translate(s * (hw + 0.02), 4.15, zc)); group.add(new THREE.Mesh(keep(mergeGeometries(gl)), keep(new THREE.MeshBasicMaterial({ map: sky, color: new THREE.Color(1.25, 1.3, 1.34) })))); gl.forEach(g => g.dispose());

  // ---- каркас і покрівля ----
  const N = Math.round(len / 5) + 1, step = (len - 0.5) / (N - 1), fr1 = new Batch(kit), G = 0xaeb6b8; for (const s of [-1, 1]) { fr1.add(box(0.05, eave, 0.24, 0), 'enamel', G, [s * (hw - 0.18), eave / 2, 0]); for (const q of [-1, 1]) fr1.add(box(0.26, eave, 0.035, 0), 'enamel', G, [s * (hw - 0.18), eave / 2, q * 0.12]); fr1.add(box(0.32, 0.9, 0.3, 0), 'enamel', 0xe0a800, [s * (hw - 0.18), 0.55, 0]); }
  for (const y of [eave - 0.12, eave + 0.38]) fr1.add(box(hw * 2 - 0.3, 0.1, 0.12, 0), 'enamel', G, [0, y, 0]); const nb = Math.round(hw * 2 / 1.1); for (let i = 0; i < nb; i++) { const w = (hw * 2 - 0.4) / nb, x = -hw + 0.2 + (i + 0.5) * w; fr1.add(box(Math.hypot(w, 0.46), 0.05, 0.05, 0), 'enamel', G, [x, eave + 0.13, 0], [0, 0, (i % 2 ? -1 : 1) * Math.atan2(0.46, w)]); }
  const tmp = new THREE.Group(); for (const m of fr1.build(tmp)) { const I = new THREE.InstancedMesh(m.geometry, m.material, N); for (let i = 0; i < N; i++) I.setMatrixAt(i, M4.makeTranslation(0, 0, z0 + 0.25 + i * step)); I.receiveShadow = true; I.frustumCulled = false; group.add(I); }
  const r = new Batch(kit); r.add(box(hw * 2, 0.06, len, 0), 'matte', 0xc9cecd, [0, eave + 0.5, zc]); for (let z = z0 + 1; z < z1; z += 2) r.add(box(hw * 2, 0.08, 0.06, 0), 'enamel', G, [0, eave + 0.45, z]);
  // світильники
  const lamps = []; for (const x of [-hw * 0.5, hw * 0.45]) for (let z = z0 + 2.4; z < z1; z += 4.2) { lamps.push([x, z]); r.add(box(0.34, 0.08, 1.24, 0.02), 'enamel', 0xdde1e0, [x, eave - 0.36, z]); for (const d of [-0.45, 0.45]) r.add(cyl(0.006, 0.4, 5), 'steel', 0x555, [x, eave - 0.14, z + d]); } r.build(group, { cast: false });
  const tubes = new THREE.InstancedMesh(keep(new THREE.PlaneGeometry(0.27, 1.16)), keep(new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.75, 2.8) })), lamps.length); lamps.forEach(([x, z], i) => tubes.setMatrixAt(i, M4.makeRotationX(Math.PI / 2).setPosition(x, eave - 0.402, z))); tubes.frustumCulled = false; group.add(tubes);

  // ---- ворота ----
  const p = new Batch(kit), det = new Batch(kit), yard = canvasTexture(512, 420, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#8fbadb'); g.addColorStop(0.56, '#e3ebe8'); g.addColorStop(0.57, '#93a267'); g.addColorStop(0.68, '#a9a79b'); g.addColorStop(1, '#8f8e86'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = '#74855a'; for (let i = 0; i < 40; i++) { x.beginPath(); x.arc(i * 14, h * 0.56, 9 + 8 * Math.abs(Math.sin(i * 5.3)), 0, 7); x.fill(); } }); keep(yard);
  const out = new THREE.Mesh(keep(new THREE.PlaneGeometry(4.8, 4)), keep(new THREE.MeshBasicMaterial({ map: yard }))); out.position.set(0, 2, z1 - 0.02); out.rotation.y = Math.PI; group.add(out);
  for (const s of [-1, 1]) { p.add(box(0.16, 4, 0.2, 0.01), 'enamel', 0xe0a800, [s * 2.48, 2, z1 - 0.1]); p.add(cylC(0.07, 0.95, 16), 'enamel', 0xe0a800, [s * 2.25, 0.48, z1 - 0.8]); } p.add(box(5.2, 0.42, 0.42, 0.03), 'enamel', 0x8b9799, [0, 4.2, z1 - 0.24]);
  o.props?.(p, det); p.build(group); det.build(group, { cast: false });

  // ---- світло ----
  scene.background = new THREE.Color(0xb7c4c9); scene.fog = new THREE.Fog(0xb7c4c9, 22, 70); group.add(new THREE.HemisphereLight(0xe6eef2, 0x6d6f69, 1.05));
  const sun = new THREE.DirectionalLight(0xfff6e8, 2.0); sun.position.set(3.2, 12, 4); group.add(sun, sun.target); if (quality.shadows) { sun.castShadow = true; sun.shadow.mapSize.setScalar(Math.max(1024, quality.shadowMap)); Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 22 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.015; }
  return {
    group, sun,
    update(dt, focus) { const x = Math.round(focus.x * 2) / 2, z = Math.round(focus.z * 2) / 2; sun.target.position.set(x, 0, z); sun.position.set(x + 3.2, 12, z + 4); },
    dispose() { sun.dispose(); own.forEach(q => q.dispose?.()); group.traverse(q => { if (q.isMesh && !own.includes(q.geometry)) q.geometry.dispose(); }); scene.remove(group); }
  };
}

/** Оточення для відблисків: світлий цех, лампи вгорі, вікна з боків */
export function shedEnvironment(renderer) {
  const s = new THREE.Scene(), geo = new THREE.BoxGeometry(1, 1, 1), mats = [], add = (r, g, b, w, h, d, x, y, z, side = THREE.FrontSide) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), side }); mats.push(m); const q = new THREE.Mesh(geo, m); q.scale.set(w, h, d); q.position.set(x, y, z); s.add(q); };
  add(0.42, 0.45, 0.47, 15, 7, 24, 0, 2.6, 0, THREE.BackSide); add(0.2, 0.21, 0.21, 14.9, 0.1, 23.9, 0, -0.85, 0); for (const x of [-7.4, 7.4]) add(2.4, 2.7, 2.9, 0.1, 1.4, 23, x, 3.6, 0); for (const x of [-3.7, 3.4]) for (let z = -9; z < 10; z += 4.2) add(11, 11.6, 12, 0.34, 0.1, 1.2, x, 5.4, z); add(0.1, 0.12, 0.13, 0.1, 1.6, 23, -7.3, 0, 0);
  const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(s, 0.015, 0.1, 60); pm.dispose(); geo.dispose(); mats.forEach(m => m.dispose()); return rt;
}
