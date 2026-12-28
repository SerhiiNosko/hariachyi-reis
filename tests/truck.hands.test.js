// Рукавиця охоплює обід і під час перехоплення не проходить крізь нього; руки не схрещуються.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { gloveGeometry, createHands, openWeights, regrip, rimDistance, LIFT } from '../src/truck/model/hands.js';

const RIM = 0.225, R = 0.0165;
test('пальці торкаються обода з усіх боків', () => {
  const { P } = gloveGeometry(RIM, R, 0.0046, false);
  for (const f of P.F) { const tip = f.p[3], d = rimDistance(tip.x, tip.y, tip.z, RIM) - R - f.r; assert.ok(Math.abs(d) < 0.004, `кінчик пальця за ${(d * 1000).toFixed(1)} мм від обода`); assert.ok(tip.x < 0, 'кінчик має бути з внутрішнього боку обода'); }
});
test('хват і перехоплення: жодна вершина не заходить в обід', () => {
  for (const step of [0.0032, 0.0046]) {
    const { geo } = gloveGeometry(RIM, R, step, false), p = geo.attributes.position, M = geo.morphAttributes.position, w = [0, 0, 0]; let worst = 1;
    for (let i = 0; i <= 40; i++) { const [o, l] = regrip(i / 40); openWeights(o, w); for (let v = 0; v < p.count; v++) { let x = p.getX(v), y = p.getY(v), z = p.getZ(v); for (let k = 0; k < 3; k++) { x += w[k] * M[k].getX(v); y += w[k] * M[k].getY(v); z += w[k] * M[k].getZ(v); } worst = Math.min(worst, rimDistance(x + LIFT[0] * l, y, z + LIFT[1] * l, RIM) - R); } }
    assert.ok(worst > -0.0005, `крок ${step}: ${(worst * 1000).toFixed(2)} мм`);
  }
});
test('за найшвидшого повороту руки лишаються кожна на своєму боці, а рукави не розтягуються', () => {
  const wheel = new THREE.Group(); wheel.position.set(-0.56, 1.93, -4.16); wheel.rotation.x = -Math.PI / 4;
  const h = createHands({ group: new THREE.Group(), wheel, mats: {}, quality: { id: 'low' }, RIM, R, DX: -0.56 }), s = new THREE.Vector3(); let turn = 0;
  for (const dir of [1, -1]) for (let i = 0; i < 160; i++) { turn += dir * 0.11; h.update(1 / 60, turn, dir * 0.11); for (const q of h.hands) { assert.ok(q.m * Math.cos(q.a) > 0.1, `рука ${q.m}: кут ${q.a.toFixed(2)}`); s.setFromMatrixScale(q.fore.matrix); assert.ok(Math.abs(s.y - 1) < 1e-6); } }
  h.dispose();
});
