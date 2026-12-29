// Розкритий штамп і метал у ньому: дві половини з вирізаною чвертю, заготовка, поковка за ступенем заповнення. Спільне для преса кузні й сервопреса на лінії.
import * as THREE from 'three';
import { hotMaterial, flatLathe, canvasTexture } from './build.js';
import { createBillet } from './billet.js';
import { addDetail, detailTexture } from './models/load.js';
import { metalShape, cavity, GUTTER } from './diefill.js';

const ANG = 0.5, START = ANG + Math.PI / 4, LEN = Math.PI * 1.5;
/** Лампа над станцією тіні не дає і світила б крізь верх преса: під траверсою приглушуємо лампу й сонце, жар поковки (точкове світло) – ні */
export function shadeInside(mat, g) {
  g.updateWorldMatrix(true, false); const inv = { value: g.matrixWorld.clone().invert() }, old = mat.onBeforeCompile, key = mat.customProgramCacheKey(), SPOT = '#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )';
  mat.onBeforeCompile = (s, r) => {
    old.call(mat, s, r); s.uniforms.toSt = inv;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n uniform mat4 toSt; varying vec3 vSt;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vSt = (toSt * modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n varying vec3 vSt;')
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace(SPOT, 'vec3 pD = reflectedLight.directDiffuse, pS = reflectedLight.directSpecular;\n' + SPOT) + `
      { float under = smoothstep(.93, .84, abs(vSt.x)) * smoothstep(4.6, 4.3, vSt.y) * smoothstep(1.25, .95, vSt.z), k = mix(1., mix(.10, .42, smoothstep(-.4, 1., vSt.z)), under);
        reflectedLight.directDiffuse = mix(pD, reflectedLight.directDiffuse, k); reflectedLight.directSpecular = mix(pS, reflectedLight.directSpecular, k); }`);
  }; mat.customProgramCacheKey = () => key + 'under';
}


/** g – станина, slide – повзун (його y = y + зазор), y і z – робоча поверхня нижнього штампа */
export function createDieWork({ kit, quality, g, slide, y, z }) {
  // штамп: дві половини з вирізаною чвертю
  const hatch = canvasTexture(128, 128, (x, w, h) => { x.fillStyle = '#93a7b3'; x.fillRect(0, 0, w, h); x.strokeStyle = '#4b606d'; x.lineWidth = 5; for (let i = -4; i < 9; i++) { x.beginPath(); x.moveTo(i * 32, 0); x.lineTo(i * 32 + 128, 128); x.stroke(); } }); hatch.wrapS = hatch.wrapT = THREE.RepeatWrapping;
  const dieM = new THREE.MeshStandardMaterial({ color: 0x8a9297, metalness: 0.85, roughness: 0.36, side: THREE.DoubleSide }), cutM = new THREE.MeshStandardMaterial({ map: hatch, metalness: 0.1, roughness: 0.6, side: THREE.DoubleSide });
  const lower = new THREE.Group(), upper = new THREE.Group(); lower.position.set(0, y, z); g.add(lower); slide.add(upper); upper.position.z = 0.2;
  let part = null, flashT = 1.6;
  if (quality.id !== 'low') addDetail(dieM, detailTexture(kit), { scale: 11, bump: 0.00004, rough: 0.35 });
  // зріз штампотримача: інша деталь – штрихування в інший бік; темніше за штамп, щоб око лишалося на рівчаку
  const holdM = new THREE.MeshStandardMaterial({ map: hatch, color: 0x4d565b, metalness: 0.1, roughness: 0.75 });
  for (const [w, h, y] of [[0.7, 0.066, 0.118], [0.488, 0.298, 0.312]]) { const q = new THREE.PlaneGeometry(w, h), uv = q.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, -uv.getX(i) * w * 16, uv.getY(i) * h * 16); const c = new THREE.Mesh(q, holdM); c.position.set(0, y, 0.1805); c.receiveShadow = true; slide.add(c); }
  /** Перебудувати обидві половини під деталь і товщину облою */
  function dies(p, f) {
    part = p; flashT = f;
    for (const [grp, s] of [[upper, 1], [lower, -1]]) {
      grp.children.slice().forEach(c => { c.geometry.dispose(); grp.remove(c); }); const Ro = part.D / 2 + part.land.b + GUTTER.w + 22, pts = [], h = 78; for (let i = 0; i <= 90; i++) { const r = Math.max(0.05, Ro * i / 90); pts.push(new THREE.Vector2(r / 1000, cavity(part, r, flashT)[s > 0 ? 0 : 1] / 1000)); }
      pts.push(new THREE.Vector2(Ro / 1000, s * h / 1000), new THREE.Vector2(0.00005, s * h / 1000));
      grp.add(new THREE.Mesh(flatLathe(pts.slice(0, -1), 60, START, LEN), dieM), new THREE.Mesh(flatLathe(pts.slice(-2), 60, START, LEN), dieM));
      const sh = new THREE.Shape(pts); for (const a of [START, START + LEN]) { const c = new THREE.ShapeGeometry(sh), uv = c.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 26, uv.getY(i) * 26); c.rotateY(a - Math.PI / 2); grp.add(new THREE.Mesh(c, cutM)); }
      grp.children.forEach(m => { m.castShadow = m.receiveShadow = true; });
    }
  }
  // метал: стала топологія, вершини переписуються
  const n = 60, m = 48, out = { r: new Float32Array(n), top: new Float32Array(n), bot: new Float32Array(n) }, mat = hotMaterial(kit), core = hotMaterial(kit); mat.side = core.side = THREE.DoubleSide; core.userData.core = true;
  const mg = new THREE.BufferGeometry(), P = new Float32Array(n * (m + 1) * 2 * 3), U = new Float32Array(n * (m + 1) * 2 * 2), I = []; for (let s = 0; s < 2; s++) for (let j = 0; j < m; j++) for (let i = 0; i < n - 1; i++) { const a = s * n * (m + 1) + j * n + i, c = a + n; s ? I.push(a, a + 1, c, a + 1, c + 1, c) : I.push(a, c, a + 1, a + 1, c, c + 1); }
  mg.setAttribute('position', new THREE.BufferAttribute(P, 3)); mg.setAttribute('uv', new THREE.BufferAttribute(U, 2)); mg.setIndex(I); const metal = new THREE.Mesh(mg, mat); metal.frustumCulled = false; metal.castShadow = true;
  const cg = new THREE.BufferGeometry(), CP = new Float32Array(n * 4 * 3), CU = new Float32Array(n * 4 * 2), CI = []; for (let s = 0; s < 2; s++) for (let i = 0; i < n - 1; i++) { const a = s * 2 * n + i * 2; CI.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } cg.setAttribute('position', new THREE.BufferAttribute(CP, 3)); cg.setAttribute('uv', new THREE.BufferAttribute(CU, 2)); cg.setIndex(CI); const cut = new THREE.Mesh(cg, core); cut.frustumCulled = false;
  const work = new THREE.Group(); work.add(metal, cut); work.position.copy(lower.position); work.visible = false; g.add(work);
  const billet = createBillet(kit), whole = billet.mesh; whole.visible = false; g.add(whole);
  function setMetal(gap, f, V) {
    metalShape(part, { gap, fill: f, V, flashT, r0: part.D * 0.31 }, out);
    for (let s = 0; s < 2; s++) for (let j = 0; j <= m; j++) { const a = START + LEN * j / m, sn = Math.sin(a), cs = Math.cos(a); for (let i = 0; i < n; i++) { const k = s * n * (m + 1) + j * n + i, r = out.r[i] / 1000; P[k * 3] = r * sn; P[k * 3 + 1] = (s ? out.bot[i] : out.top[i]) / 1000; P[k * 3 + 2] = r * cs; U[k * 2] = r * sn * 8; U[k * 2 + 1] = r * cs * 8; } }
    for (let s = 0; s < 2; s++) { const a = s ? START + LEN : START, sn = Math.sin(a), cs = Math.cos(a); for (let i = 0; i < n; i++) for (let q = 0; q < 2; q++) { const k = s * 2 * n + i * 2 + q, r = out.r[i] / 1000, y = (q ? out.bot[i] : out.top[i]) / 1000; CP[k * 3] = r * sn; CP[k * 3 + 1] = y; CP[k * 3 + 2] = r * cs; CU[k * 2] = r * 8; CU[k * 2 + 1] = y * 8; } }
    mg.attributes.position.needsUpdate = mg.attributes.uv.needsUpdate = cg.attributes.position.needsUpdate = cg.attributes.uv.needsUpdate = true; mg.computeVertexNormals(); cg.computeVertexNormals();
  }
  return {
    /** Половини штампа будують аж під деталь: ці сітки – для warm.js */
    later: [dieM, cutM].map(m => { const q = new THREE.Mesh(new THREE.BufferGeometry(), m); q.castShadow = q.receiveShadow = true; return q; }),
    lower, upper, work, whole, billet, mat, core, dies, setMetal,
    /** Температура металу на вигляд; осердя світиться сильніше */
    setT(T) { mat.userData.setT(T); billet.setT(T); core.userData.setT(Math.min(1250, T + 25)); core.emissiveIntensity *= 1.25; },
    dispose() { mat.dispose(); billet.dispose(); core.dispose(); dieM.dispose(); cutM.dispose(); holdM.dispose(); hatch.dispose(); }
  };
}
