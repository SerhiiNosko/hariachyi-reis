// Хват кліщів: отвір кулака – точно в заданій точці важеля, вісь кулака – вздовж важеля, кістки не розтягуються.
import test from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from 'three';
import { createPerson, grip, sit, reach } from '../src/people/index.js';
const HOLE = [0.020, -0.104, -0.010], AXIS = new THREE.Vector3(0.376, 0.240, -0.895).normalize();

test('кулаки сидять на важелях кліщів для різного розкриття й нахилу', () => {
  const p = createPerson({ kind: 'tech', quality: 'low' }), b = p.bones, tq = new THREE.Quaternion();
  for (const open of [0, 0.03, 0.1, 0.25]) for (const pitch of [-0.12, 0.1, -0.35]) for (const [s, m] of [['L', -1], ['R', 1]]) {
    tq.setFromEuler(new THREE.Euler(pitch, 0, 0)); const pt = new THREE.Vector3(m * (0.047 + 0.62 * open), 0, 0.265).applyQuaternion(tq).add(new THREE.Vector3(0.02, -0.2, -0.57)), dir = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), m * open).applyQuaternion(tq);
    for (const k of ['sh', 'el', 'ha']) b[k + s].quaternion.identity(); grip(b, s, pt, dir, 1); p.mesh.updateMatrixWorld(true);
    const at = b['ha' + s].localToWorld(new THREE.Vector3(-m * HOLE[0], HOLE[1], HOLE[2])), want = b.chest.localToWorld(pt.clone()), ax = AXIS.clone().setX(-m * AXIS.x).transformDirection(b['ha' + s].matrixWorld), d = dir.clone().transformDirection(b.chest.matrixWorld);
    assert.ok(at.distanceTo(want) < 0.002, `${s}, розкриття ${open}, нахил ${pitch}: ${(at.distanceTo(want) * 1000).toFixed(1)} мм`); assert.ok(ax.dot(d) > 0.999);
  }
  p.dispose();
});
test('водій сидить і дістає кермо; dispose не чіпає іншої такої самої людини', () => {
  const a = createPerson({ kind: 'driver', quality: 'low' }), c = createPerson({ kind: 'driver', quality: 'low' }); sit(a); reach(a, 'L', [-0.2, 1.25, -0.6]); a.mesh.updateMatrixWorld(true);
  assert.ok(a.bones.haL.localToWorld(new THREE.Vector3(0, -0.07, 0)).distanceTo(new THREE.Vector3(-0.2, 1.25, -0.6)) < 0.03); a.setExtra(false); assert.ok(a.mesh.geometry.drawRange.count < c.mesh.geometry.index.count);
  let gone = 0; c.mesh.material.addEventListener('dispose', () => gone++); a.dispose(); a.dispose(); assert.equal(gone, 0); c.dispose(); assert.equal(gone, 1);
});
