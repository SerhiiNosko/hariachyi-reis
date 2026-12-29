// Вантажівка зовні: грані дивляться назовні з обох боків, шланги тримаються за свої головки.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Kit, LAMP, createMaterials } from '../src/truck/model/kit.js';
import { headlamp, grille, fairing, backWall, tailLamp, TAIL, board, HOSE } from '../src/truck/model/outside.js';
import { createHoses } from '../src/truck/model/hoses.js';
import { shieldAt } from '../src/truck/model/glasses.js';
import { decode } from '../src/people/index.js';
import { PEOPLE } from '../src/people/data.js';

/** Частка площі, де обхід трикутника збігається з нормалями вершин; заодно ловить NaN. */
const facing = kit => { let good = 0, all = 0; const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), N = new THREE.Vector3();
  for (const p of kit.parts.values()) { assert.ok(p.pos.every(Number.isFinite) && p.nor.every(Number.isFinite), 'є NaN'); for (let i = 0; i < p.idx.length; i += 3) { const [a, b, c] = [p.idx[i], p.idx[i + 1], p.idx[i + 2]]; A.fromArray(p.pos, a * 3); B.fromArray(p.pos, b * 3).sub(A); C.fromArray(p.pos, c * 3).sub(A); B.cross(C); const s = B.length(); N.fromArray(p.nor, a * 3); all += s; if (B.dot(N) > 0) good += s; } }
  return good / all; };
for (const lite of [false, true]) for (const [name, f] of [['фара ліва', k => headlamp(k, -1)], ['фара права', k => headlamp(k, 1)], ['решітка', grille], ['обтічник лівий', k => fairing(k, -1)], ['обтічник правий', k => fairing(k, 1)], ['задня стінка', backWall], ['ліхтар', k => tailLamp(k, 0.9, 0.9, 9, 0.5, 0.14, [[-0.15, 0.12, TAIL.amber, LAMP.left], [0, 0.12, TAIL.red, LAMP.brake], [0.15, 0.08, 0xffffff, LAMP.reverse]])], ['борт', k => board(k, new THREE.Matrix4(), 3, 5)]])
  test(`зовні: ${name}, ${lite ? 'спрощено' : 'повністю'} – обхід граней збігається з нормалями`, () => { const k = new Kit(lite); f(k); const q = facing(k); assert.ok(k.parts.size > 0 && q > 0.97, `збіг лише ${(q * 100).toFixed(1)} %`); });

test('шланги: кінці стоять на головках за будь-якого кута зчіпки, без зміни кута сітка не перебудовується', () => {
  const tractor = new THREE.Group(), trailer = new THREE.Group(), h = createHoses({ tractor, trailer, material: new THREE.MeshBasicMaterial() }), a = h.mesh.geometry.attributes.position, one = a.count / HOSE.from.length, mid = (s, n) => { const v = new THREE.Vector3(); for (let j = 0; j < n; j++) v.add(new THREE.Vector3().fromBufferAttribute(a, s + j)); return v.divideScalar(n); };
  for (const deg of [0, 25, -60]) { trailer.rotation.y = deg * Math.PI / 180; h.update(); for (let i = 0; i < HOSE.from.length; i++) { const to = new THREE.Vector3().fromArray(HOSE.to[i]).applyMatrix4(trailer.matrix); assert.ok(mid(i * one, 6).distanceTo(new THREE.Vector3().fromArray(HOSE.from[i])) < 0.004); assert.ok(mid((i + 1) * one - 6, 6).distanceTo(to) < 0.004); } }
  const v = a.version; h.update(); assert.equal(a.version, v); trailer.rotation.y = 0.4; h.update(); assert.ok(a.version > v); h.dispose();
});

test('окуляри водія: у моделі людини щиток там, де його знімає glasses.js', () => {
  const d = decode(PEOPLE.driver, 0), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(d.position, 3)); g.setIndex(new THREE.BufferAttribute(d.index, 1));
  assert.ok(shieldAt(g), 'модель водія перезібрано: онови SHIELD у src/truck/model/glasses.js'); assert.ok(!shieldAt(g, [7950, 8322]) && !shieldAt(g, [7956, 8325]), 'щиток займає рівно цей відрізок');
});

test('подряпини, сколи й болото – лише на «Високій»: на «Середній» і «Низькій» шейдери вантажівки їх не мають', () => {
  const ctx = new Proxy({}, { get: (_, k) => k === 'createImageData' || k === 'getImageData' ? (a, b, w, h) => ({ data: new Uint8ClampedArray((h ? w * h : a * b) * 4), width: w ?? a, height: h ?? b }) : /Gradient$/.test(String(k)) ? () => ({ addColorStop() {} }) : () => {}, set: () => true });
  const had = globalThis.document, el = () => ({ width: 1, height: 1, style: {}, getContext: () => ctx }); globalThis.document = { createElement: el, createElementNS: el };
  try {
    const { vertexShader, fragmentShader } = THREE.ShaderLib.physical, code = (id, k) => { const s = { uniforms: {}, vertexShader, fragmentShader }; createMaterials({ id }).all[k].onBeforeCompile(s); return s; };
    for (const k of ['paint', 'dark', 'metal']) { for (const id of ['low', 'medium']) { const s = code(id, k); assert.ok(!s.fragmentShader.includes('uMud') && !s.uniforms.uMud, `${id} ${k}`); } const h = code('high', k); assert.ok(h.uniforms.uMud && h.fragmentShader.includes('tkMd') && !h.fragmentShader.includes('PRIME'), k); }
  } finally { if (had === undefined) delete globalThis.document; else globalThis.document = had; }
});
