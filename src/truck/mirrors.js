// Робочі дзеркала. Камера стоїть у дзеркалі й дивиться назад; один знімок дає і плоске (центр кадру), і ширококутне дзеркало.
// Малюється з onBeforeRender самого дзеркала: поза кадром нічого не коштує. Ліве й праве – через кадр.
import * as THREE from 'three';

export function createMirrors({ quality, cab }) {
  if (quality.id === 'low') return null;
  const hi = quality.id === 'high', W = hi ? 512 : 256, H = hi ? 704 : 352, FOV = 56, CROP = Math.tan(13 * Math.PI / 180) / Math.tan(FOV * Math.PI / 360);
  const sides = [], tmp = new THREE.Vector3(), aim = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), clear = new THREE.Color();
  let frame = 0, drawn = -1, busy = false, enabled = false;
  function render(s, renderer, scene) {
    if (busy || !enabled || drawn === frame || frame % (hi ? 2 : 4) !== s.phase * (hi ? 1 : 2)) return; drawn = frame; busy = true;
    const rt = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate, ac = renderer.autoClear, xr = renderer.xr.enabled, a = renderer.getClearAlpha(); renderer.getClearColor(clear);
    cab.updateWorldMatrix(true, false); s.cam.position.copy(s.pos).applyMatrix4(cab.matrixWorld); aim.copy(s.dir).transformDirection(cab.matrixWorld); m4.lookAt(tmp.set(0, 0, 0), aim, up); s.cam.quaternion.setFromRotationMatrix(m4); s.cam.updateMatrixWorld();
    renderer.xr.enabled = false; renderer.shadowMap.autoUpdate = false; renderer.autoClear = true; cab.visible = false;
    renderer.setRenderTarget(s.rt); renderer.state.buffers.depth.setMask(true); renderer.clear(); renderer.render(scene, s.cam);
    cab.visible = true; renderer.xr.enabled = xr; renderer.shadowMap.autoUpdate = auto; renderer.autoClear = ac; renderer.setClearColor(clear, a); renderer.setRenderTarget(rt); busy = false;
  }
  for (const m of [-1, 1]) {
    const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: hi ? 2 : 0 }), cam = new THREE.PerspectiveCamera(FOV, W / H, 0.4, hi ? 420 : 200);
    sides.push({ m, rt, cam, phase: m < 0 ? 0 : 1, pos: new THREE.Vector3(m * 1.53, 2.42, -4.68), dir: new THREE.Vector3(m * 0.055, -0.085, 1).normalize(), meshes: [], mat: new THREE.MeshBasicMaterial({ map: rt.texture }) });
  }
  return {
    sides,
    /** Поверхня з віддзеркаленням. u0,v0 – центр кадру, k – частка висоти; ширина – за пропорцією w/h. */
    surface(i, w, h, { k = CROP, v0 = 0.5, u0 = 0.5, geometry } = {}) {
      const s = sides[i], g = geometry ?? new THREE.PlaneGeometry(w, h), uv = g.attributes.uv, kw = Math.min(1, k * (w / h) / (W / H));
      for (let j = 0; j < uv.count; j++) uv.setXY(j, u0 + (0.5 - uv.getX(j)) * kw, v0 + (uv.getY(j) - 0.5) * k);        // u навпаки – це й робить кадр дзеркальним
      const mesh = new THREE.Mesh(g, s.mat); mesh.onBeforeRender = (r, sc) => render(s, r, sc); s.meshes.push(mesh); return mesh;
    },
    update(on) { frame++; enabled = on; },
    dispose() { for (const s of sides) { s.rt.dispose(); s.mat.dispose(); for (const m of s.meshes) m.geometry.dispose(); } }
  };
}
