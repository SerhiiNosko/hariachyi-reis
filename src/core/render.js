// Рендер: один WebGLRenderer, постпроцес і каскадні тіні на high, адаптивна роздільність. Проходи – у src/render/.
import * as THREE from 'three';
import { createCascades, findSun } from '../render/cascades.js';
import { createPost } from '../render/post.js';
import { createScaler, floorOf, startOf } from './quality.js';
import { openExposure } from '../render/tone.js';
import '../render/sheen.js';
import '../render/edges.js';
import '../render/shade.js';

// Баланс світла просто неба: сонце сильніше, розсіяне світло слабше – тінь стає видною й холодною
const OPEN = { sun: 1.3, env: 0.72, key: 0.2, power: 0.42, lo: 0.5, day: 1.12, night: 1.9 }, HALL = { key: 0.16, power: 0.25, lo: 0.8, day: 1.15, night: 1.15 }, step = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

/** light – вбудована карта: починаємо з меншої роздільності й без згладжування: воно коштує шосту частину кадру, а різниці майже не видно */
export function createRender(canvas, quality, light = false) {
  const high = quality.id === 'high', renderer = new THREE.WebGLRenderer({ canvas, antialias: quality.id === 'medium' && !light, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.CustomToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = quality.shadows; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;                                       // карти тіней – рівно раз за кадр, а не в кожному проході
  renderer.info.autoReset = false;
  const maxPR = Math.min(window.devicePixelRatio || 1, quality.pixelRatio), eye = new THREE.Vector3(), was = new THREE.Vector3();
  const area = () => (canvas.clientWidth || innerWidth) * (canvas.clientHeight || innerHeight), scale = createScaler(maxPR, () => floorOf(area()), light ? startOf(area()) : maxPR); let pr = scale.pr, w = 0, h = 0, last = null, sun = null; const post = high ? createPost() : null, cascades = high ? createCascades(quality.shadowMap) : null; // на low і medium – прямий рендер: без зайвих проходів

  function resize(force) {
    const W = canvas.clientWidth || innerWidth, H = canvas.clientHeight || innerHeight;
    if (!force && W === w && H === h) return;
    w = W; h = H; renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
    post?.size(Math.round(w * pr), Math.round(h * pr));
  }
  /** Вирізані краї (листя, трава, знаки) віддаємо в покриття пікселя – див. render/edges.js. Лише high: на medium це +0,2 мс. */
  const soften = scene => { if (high) scene.traverse(o => { for (const m of [].concat(o.material ?? [])) if (m.alphaTest > 0 && !m.transparent && !m.alphaToCoverage) { m.alphaToCoverage = true; m.needsUpdate = true; } }); };
  function draw(scene, camera, dt) {
    if (scene !== last || (sun && sun.parent?.parent !== scene)) { sun = findSun(scene); soften(scene); post?.cut(); last = scene; }   // світ могли замінити іншим у тій самій сцені: старе сонце тримало б усю його геометрію
    const I = sun?.intensity ?? 0, E = scene.environmentIntensity, L = sun ? OPEN : HALL, day = step(0.2, 2.4, I); renderer.shadowMap.needsUpdate = true;
    if (sun) { cascades?.fit(scene, camera); sun.intensity = I * L.sun; scene.environmentIntensity = E * L.env; }
    if (post) {
      post.look.exposure.x = L.key; post.look.exposure.y = L.power; post.look.limits.set(L.lo, L.night + (L.day - L.night) * day);
      eye.setFromMatrixPosition(camera.matrixWorld); if (eye.distanceToSquared(was) > 100) post.cut(); was.copy(eye);
      renderer.setRenderTarget(post.scene); renderer.render(scene, camera); post.render(renderer, camera, dt, sun && scene.userData.cascades);
    } else { renderer.toneMappingExposure = sun ? openExposure(I) : 1.07; renderer.render(scene, camera); }
    if (sun) { sun.intensity = I; scene.environmentIntensity = E; }
  }
  return {
    renderer,
    get pixelRatio() { return pr; },
    render(scene, camera, dt) {
      resize(false);
      const a = w / Math.max(1, h); if (Math.abs(camera.aspect - a) > 1e-3) { camera.aspect = a; camera.updateProjectionMatrix(); }
      renderer.info.reset(); draw(scene, camera, dt);
    },
    /** Скомпілювати шейдери й завантажити текстури до першого кадру гри – без завмирання на старті */
    async prepare(scene, camera) {
      resize(true); cascades?.attach(scene); soften(scene); const tex = new Set(); scene.traverse(o => { for (const m of [].concat(o.material ?? [])) for (const k in m) if (m[k]?.isTexture) tex.add(m[k]); });
      renderer.setRenderTarget(post ? post.scene : null);                      // програма залежить від цілі рендеру: тон і колір інші, ніж на екрані
      try { await renderer.compileAsync(scene, camera); } finally { renderer.setRenderTarget(null); }
      for (const x of tex) if (x.image && !x.isRenderTargetTexture) renderer.initTexture(x);
      this.render(scene, camera, 0.016);
    },
    /** true – роздільність уже мінімальна, а кадрів однаково менше ніж 36 за секунду понад 6 с */
    get struggling() { return scale.hard > 6; },
    /** Тримати ≥ 45 к/с роздільністю */
    adapt(dt) { if (scale.step(dt)) { pr = scale.pr; resize(true); } },
    dispose() { post?.dispose(); renderer.dispose(); }
  };
}
