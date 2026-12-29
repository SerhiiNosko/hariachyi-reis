// Розігрів шейдерів (src/plant/warm.js): кожен матеріал зали має побувати в кадрі до початку роботи, а піщинки – зникнути.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { warmUp, prepare } from '../src/plant/warm.js';

const mesh = (m, cast = false) => { const o = new THREE.Mesh(new THREE.BoxGeometry(), m); o.castShadow = cast; return o; };
/** Кадр: як у three.js, спершу складається список видимого, потім малюється й викликаються onAfterRender */
function frame(group) { const list = group.children.filter(o => o.visible); list.forEach(o => o.onAfterRender()); return list; }

test('розігрів показує й сховані матеріали, і ті, що з\'являться пізніше, а тоді прибирає себе', () => {
  const scene = new THREE.Scene(), seen = new THREE.MeshBasicMaterial(), hidden = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }), later = new THREE.MeshStandardMaterial();
  const inside = new THREE.Group(); inside.visible = false; inside.add(mesh(hidden, true)); const rollers = new THREE.InstancedMesh(new THREE.BoxGeometry(), seen, 4); rollers.castShadow = true; scene.add(mesh(seen), rollers, inside);
  const own = scene.children.length; warmUp(scene, [new THREE.Mesh(new THREE.BufferGeometry(), later)]); assert.equal(scene.children.length, own + 1);
  const group = scene.children.at(-1), shown = new Set(), casts = []; let n = 0;
  while (group.parent && n++ < 50) { const list = frame(group); assert.ok(list.length <= 3, 'не більше трьох піщинок за кадр'); for (const o of list) { shown.add(o.material); assert.equal(o.frustumCulled, false); assert.ok(o.geometry.attributes.position.count > 0, 'порожню сітку замінено'); if (o.castShadow) casts.push(o.isInstancedMesh); } }
  assert.equal(group.parent, null, 'піщинки прибрано'); assert.deepEqual([seen, hidden, later].map(m => shown.has(m)), [true, true, true]);
  assert.ok(casts.some((v, i) => i && !v && casts[i - 1]), 'звичайна сітка кидає тінь одразу після повторюваної');
  assert.equal(inside.visible, false, 'справжні сітки не чіпаємо'); assert.equal(scene.children.length, own);
});

test('шейдери віддаємо одразу й після догрузки моделей; закрита зала нічого не збирає', async () => {
  const calls = [], renderer = { getRenderTarget: () => null, setRenderTarget() {}, compile: (o, c, target) => calls.push(target ? 'later' : 'scene') }, camera = new THREE.PerspectiveCamera(), quality = { id: 'low' };
  const run = () => { const scene = new THREE.Scene(); let ok; scene.add(mesh(new THREE.MeshBasicMaterial())); const ready = new Promise(r => { ok = r; }), later = mesh(new THREE.MeshBasicMaterial()), home = new THREE.Group(); home.add(later); return { scene, ok, later, home, warm: prepare({ renderer, scene, camera, quality, ready, more: [later] }) }; };
  const a = run(); assert.deepEqual(calls, ['scene', 'later'], 'перша порція – до догрузки'); a.ok(); await new Promise(r => setTimeout(r)); assert.equal(calls.length, 4); assert.equal(a.later.parent, a.home, 'сітку не забрали в її власника');
  let done = false; a.warm.done.then(() => { done = true; }); const group = a.scene.children.at(-1); await null; assert.equal(done, false); while (group.parent) frame(group); await new Promise(r => setTimeout(r)); assert.equal(done, true, 'готово лише після останньої піщинки');
  const b = run(); b.warm.stop(); b.ok(); await b.warm.done; assert.equal(calls.length, 6, 'після stop() другої порції немає'); assert.equal(b.scene.children.length, 1);
});

test('порожня сцена розігріву не потребує', () => { const s = new THREE.Scene(); warmUp(s); assert.equal(s.children.length, 0); });
