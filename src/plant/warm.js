// Розігрів шейдерів. three.js збирає шейдер, коли матеріал уперше потрапляє в кадр. Гарячий метал, відпускна піч чи злам з'являються
// аж посеред роботи, і з порожнім кешем гра щоразу завмирала на 0,1–0,35 с. Тому, поки гравець читає креслення, показуємо
// по «піщинці» з кожного матеріалу зали (справжня сітка, стиснута до часток міліметра під підлогою) і прибираємо їх.
import * as THREE from 'three';

const PER_FRAME = 3;                                       // стільки піщинок за кадр: збірка розтягується на перші пів секунди
const box = new THREE.BoxGeometry(1, 1, 1);

/** Віддати відеоядру всі шейдери зали разом: так воно збирає їх паралельно, а не по одному посеред кадру. На high сцена йде в постобробку, і шейдери там інші */
function compileAll(renderer, scene, camera, quality, more) {
  const was = renderer.getRenderTarget(), rt = quality.id === 'high' ? new THREE.WebGLRenderTarget(1, 1) : null, late = new THREE.Group(); late.children = more;   // не add(): сітки лишаються у своїх батьків
  renderer.setRenderTarget(rt); renderer.compile(scene, camera); if (more.length) renderer.compile(late, camera, scene); renderer.setRenderTarget(was); rt?.dispose();
}

/**
 * Підготувати залу. Шейдери віддаємо двічі: одразу й коли догрузяться моделі верстатів (ready); далі піщинки. more – сітки, які з'являться аж під час роботи.
 * done виконується, коли все зібрано: доти перше креслення не закривається (ui.hold)
 */
export function prepare({ renderer, scene, camera, quality, ready = null, more = [] }) {
  let live = true; compileAll(renderer, scene, camera, quality, more);
  const done = Promise.resolve(ready).catch(() => {}).then(() => { if (!live) return; compileAll(renderer, scene, camera, quality, more); return warmUp(scene, more); });
  return { done, stop() { live = false; } };
}

/** Піщинки. Повертає обіцянку: виконається, коли показано всі */
export function warmUp(scene, more = []) {
  const group = new THREE.Group(), seen = new Set(), main = [], cast = new Map(); group.scale.setScalar(1e-4); group.position.y = -0.5;
  function grain(o, shadow) {
    const g = o.geometry.attributes.position?.count ? o.geometry : box, m = o.isInstancedMesh ? new THREE.InstancedMesh(g, o.material, 1) : new THREE.Mesh(g, o.material);
    if (o.isInstancedMesh) { m.setMatrixAt(0, new THREE.Matrix4()); if (o.instanceColor) m.setColorAt(0, new THREE.Color(0)); }
    m.frustumCulled = m.visible = false; m.receiveShadow = o.receiveShadow; m.castShadow = shadow; group.add(m); return m;
  }
  const take = o => {
    if (!o.isMesh || o.isSkinnedMesh || !o.material) return; const mats = [].concat(o.material), kind = `${!!o.isInstancedMesh}${!!o.instanceColor}`;
    const key = mats.map(m => m.uuid) + kind + Object.keys(o.geometry.attributes); if (!seen.has(key)) { seen.add(key); main.push(o); }
    if (o.castShadow) cast.set(kind + mats.map(m => `${!!m.map}${m.side}`), o);
  };
  scene.traverse(take); more.forEach(take);
  const steps = []; for (let i = 0; i < main.length; i += PER_FRAME) steps.push(main.slice(i, i + PER_FRAME).map(o => grain(o, false)));
  // тіні: варіант шейдера three.js вибирає за першою сіткою після зміни «повторювана – звичайна», тож показуємо їх парами
  const all = [...cast.values()], many = all.find(o => o.isInstancedMesh), one = all.find(o => !o.isInstancedMesh);
  if (many && one) for (const o of all) steps.push([grain(o.isInstancedMesh ? one : many, true), grain(o, true)]);
  if (!steps.length) return Promise.resolve();
  let k = 0, end; const done = new Promise(r => { end = r; }); const show = v => steps[k].forEach(m => { m.visible = v; });
  const next = () => { show(false); if (++k < steps.length) return show(true); group.removeFromParent(); group.children.forEach(m => m.isInstancedMesh && m.dispose()); end(); };
  steps.forEach(s => { let left = s.length; for (const m of s) m.onAfterRender = () => { if (!--left) next(); }; }); show(true); scene.add(group); return done;
}
