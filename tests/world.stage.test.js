import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { createStage } from '../src/world/stage.js';
import { findSun } from '../src/render/cascades.js';

test('рендер знаходить сонце світу: група «world», DirectionalLight прямо в ній', () => {
  for (const shadows of [true, false]) { const scene = new THREE.Scene(), { root, sun } = createStage(scene, { shadows }); assert.equal(root.name, 'world'); assert.equal(root.parent, scene); assert.equal(sun.parent, root); assert.equal(sun.castShadow, shadows); assert.equal(findSun(scene), sun); }
});

test('світ бере групу й сонце лише зі stage.js: другого напрямленого світла немає', () => {
  const src = readFileSync(new URL('../src/world/index.js', import.meta.url), 'utf8'); assert.match(src, /createStage\(scene, quality\)/); assert.doesNotMatch(src, /new THREE\.DirectionalLight/); assert.doesNotMatch(src, /root\.name\s*=/);
});
