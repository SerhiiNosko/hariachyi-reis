// Частинки цеху: іскри, пластівці окалини, дим, пара, полум'я. Пули фіксовані, у кадрі нічого не створюється.
import * as THREE from 'three';

const SOFT = `
varying float vA; varying vec3 vC; varying float vAdd; varying float vR;
uniform sampler2D map;
void main(){
  vec2 p = gl_PointCoord - .5; float c = cos(vR), s = sin(vR); p = mat2(c,-s,s,c)*p + .5;
  float a = texture2D(map, p).r * vA; if (a < .004) discard;
  gl_FragColor = vec4(vC, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1. - vAdd));   // множимо на прозорість уже в екранному кольорі: інакше на low тонка пара сліпить
}`;
const SOFTV = `
attribute float size; attribute vec4 tint; attribute vec2 misc; uniform float px;
varying float vA; varying vec3 vC; varying float vAdd; varying float vR;
void main(){ vA = tint.a; vC = tint.rgb; vAdd = misc.x; vR = misc.y;
  vec4 mv = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * mv; gl_PointSize = min(size * px / -mv.z, 512.); }`;

function puffTexture() {
  const S = 128, cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, S, S); x.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 46; i++) {
    const a = i * 2.399, r = Math.sqrt(i / 46) * S * 0.27, R = S * (0.1 + 0.1 * ((i * 7) % 5) / 5), px = S / 2 + Math.cos(a) * r, py = S / 2 + Math.sin(a) * r;
    const g = x.createRadialGradient(px, py, 0, px, py, R); g.addColorStop(0, 'rgba(255,255,255,.13)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, S, S);
  }
  return new THREE.CanvasTexture(cv);
}

/** Пластина окалини: неправильний багатокутник, трохи вигнутий */
function flakeGeometry() { const g = new THREE.CircleGeometry(0.0052, 6), p = g.attributes.position, k = [1, 1.15, 0.8, 1.05, 0.72, 1.1, 0.9, 1.15]; for (let i = 1; i < p.count; i++) { const s = k[i % 8 === 7 ? 1 : i % 8]; p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * 0.8, -0.0012 * s); } g.rotateX(-Math.PI / 2); g.computeVertexNormals(); return g; }

export function createFx(scene, quality) {
  const k = quality.id === 'low' ? 0.45 : 1, rnd = (a, b) => a + Math.random() * (b - a);
  // ---- м'які частинки ----
  const N = Math.round(520 * k), pos = new Float32Array(N * 3), size = new Float32Array(N), tint = new Float32Array(N * 4), misc = new Float32Array(N * 2);
  const vel = new Float32Array(N * 3), life = new Float32Array(N), max = new Float32Array(N), s0 = new Float32Array(N), s1 = new Float32Array(N), a0 = new Float32Array(N), spin = new Float32Array(N), rise = new Float32Array(N);
  const g = new THREE.BufferGeometry();
  const attr = (n, a, c) => { const t = new THREE.BufferAttribute(a, c); t.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, t); return t; };
  const aP = attr('position', pos, 3), aS = attr('size', size, 1), aT = attr('tint', tint, 4), aM = attr('misc', misc, 2);
  const mat = new THREE.ShaderMaterial({ uniforms: { map: { value: puffTexture() }, px: { value: 800 } }, vertexShader: SOFTV, fragmentShader: SOFT, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts);
  let head = 0;
  function puff(x, y, z, o) {
    const i = head; head = (head + 1) % N;
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; vel[i * 3] = rnd(-1, 1) * o.spread; vel[i * 3 + 1] = o.up * rnd(0.7, 1.3); vel[i * 3 + 2] = rnd(-1, 1) * o.spread;
    life[i] = 0; max[i] = o.life * rnd(0.7, 1.3); s0[i] = o.s0; s1[i] = o.s1; a0[i] = o.a; spin[i] = rnd(-0.6, 0.6); rise[i] = o.rise ?? 0;
    tint[i * 4] = o.c[0]; tint[i * 4 + 1] = o.c[1]; tint[i * 4 + 2] = o.c[2]; tint[i * 4 + 3] = 0; misc[i * 2] = o.add ?? 0; misc[i * 2 + 1] = rnd(0, 6.28);
  }
  // ---- полум'я: площина до камери, язики – шум, що тече вгору ----
  const fm = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, k: { value: 0 }, sz: { value: new THREE.Vector2(0.5, 0.5) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 u; uniform vec2 sz; void main(){ u = uv; vec4 c = modelViewMatrix * vec4(0.,0.,0.,1.); vec3 up = normalize((viewMatrix * vec4(0.,1.,0.,0.)).xyz); vec3 rt = normalize(cross(up, vec3(0.,0.,1.))); c.xyz += rt * position.x * sz.x + up * (position.y + .5) * sz.y; gl_Position = projectionMatrix * c; }',
    fragmentShader: `varying vec2 u; uniform float t, k;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1.,0.)), f.x), mix(h(i+vec2(0.,1.)), h(i+vec2(1.,1.)), f.x), f.y); }
      float fb(vec2 p){ return n(p)*.55 + n(p*2.1+3.)*.3 + n(p*4.3+7.)*.15; }
      void main(){ vec2 p = vec2(u.x*2.-1., u.y); float f1 = fb(vec2(p.x*2.6, p.y*2.2 - t*2.6)); p.x += (f1 - .5) * .75 * p.y; float w = mix(.95, .12, pow(p.y, .75));
        float body = smoothstep(w, w*.25, abs(p.x)) * smoothstep(0., .1, p.y); float a = body * smoothstep(p.y*.95, p.y*.95 + .4, fb(vec2(p.x*3.2 + 5., p.y*2.6 - t*3.4)) + .32*(1.-p.y)); a *= k;
        vec3 c = mix(vec3(1.4,.16,.01), vec3(2.2,1.05,.22), smoothstep(.25,.95,a)); gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * a, 1.);
      }` });
  const fire = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), fm); fire.frustumCulled = false; fire.renderOrder = 6; fire.visible = false; scene.add(fire); let fireK = 0;
  // ---- іскри й окалина ----
  const M = Math.round(420 * k), iv = new THREE.InstancedMesh(new THREE.BoxGeometry(0.004, 0.004, 1), new THREE.MeshBasicMaterial({ toneMapped: false, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }), M);
  const F = Math.round(260 * k), fl = new THREE.InstancedMesh(flakeGeometry(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), F); let ledge = null;
  for (const m of [iv, fl]) { m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); }
  const sp = new Float32Array(M * 3), sv = new Float32Array(M * 3), sl = new Float32Array(M).fill(9), sm = new Float32Array(M).fill(1);
  const fp = new Float32Array(F * 3), fv = new Float32Array(F * 3), ft = new Float32Array(F).fill(99), fr = new Float32Array(F), fs = new Float32Array(F).fill(1);
  const O = new THREE.Object3D(), C = new THREE.Color(), Z = new THREE.Vector3(0, 0, 1), V = new THREE.Vector3(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < M; i++) { iv.setMatrixAt(i, zero); iv.setColorAt(i, C.set(0xffffff)); }
  for (let i = 0; i < F; i++) { fl.setMatrixAt(i, zero); fl.setColorAt(i, C.set(0x222222)); }
  let sh = 0, fh = 0, floorY = 0.004;
  const reduce = matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  return {
    object: pts,
    smoke: (x, y, z, a = 0.12) => puff(x, y, z, { spread: 0.08, up: 0.45, life: 3.2, s0: 0.12, s1: 0.9, a, c: [0.16, 0.15, 0.14] }),
    steam: (x, y, z, a = 0.3, w = 1) => puff(x + rnd(-0.2, 0.2) * w, y, z + rnd(-0.2, 0.2) * w, { spread: 0.25, up: 1.1, life: 2.2, s0: 0.18, s1: 1.2, a, c: [0.72, 0.76, 0.78] }),
    flame: (x, y, z, w = 0.15, s = 1) => { for (let i = 0; i < 3; i++) { const dx = rnd(-w, w), dz = rnd(-w, w), q = 1 - Math.hypot(dx, dz) / (w * 1.6); puff(x + dx, y + rnd(0, 0.05), z + dz, { spread: 0.05, up: (0.5 + 0.9 * q) * s, life: (0.28 + 0.3 * q) * s, s0: 0.15 * s, s1: 0.03, a: 0.3, add: 1, c: [1.9, 0.5 + 0.35 * q, 0.07] }); } },
    /** Полум'я над баком: викликати щокадру, поки горить; k 0…1 */
    fire(x, y, z, w, h, k) { fire.position.set(x, y, z); fm.uniforms.sz.value.set(w, h); fireK = Math.max(fireK, k); },
    bubble: (x, y, z) => puff(x, y, z, { spread: 0.12, up: 0.05, life: 0.45, s0: 0.012, s1: 0.05, a: 0.35, c: [0.5, 0.56, 0.6] }),
    dust: (x, y, z) => puff(x, y, z, { spread: 0.5, up: 0.15, life: 1.4, s0: 0.1, s1: 0.6, a: 0.09, c: [0.3, 0.28, 0.25] }),
    /** Іскри розлітаються вбік від (x, y, z); hot 0…1 – яскравість */
    sparks(x, y, z, n, power = 1, hot = 1) {
      for (let j = 0; j < n * k; j++) {
        const i = sh; sh = (sh + 1) % M; const a = rnd(0, 6.283), v = rnd(1.2, 4.6) * power;
        sp[i * 3] = x; sp[i * 3 + 1] = y; sp[i * 3 + 2] = z; sv[i * 3] = Math.cos(a) * v; sv[i * 3 + 1] = rnd(0.2, 2.6) * power; sv[i * 3 + 2] = Math.sin(a) * v;
        sl[i] = 0; sm[i] = rnd(0.25, 0.85); const b = rnd(2, 6) * hot; iv.setColorAt(i, C.setRGB(b, b * 0.42, b * 0.09));
      }
      iv.instanceColor.needsUpdate = true;
    },
    /** Пластівці окалини падають і темніють на підлозі */
    /** Поверхня, на яку окалина падає раніше за підлогу: { x, z, hx, hz, y } або null */
    ledge(o) { ledge = o; },
    flakes(x, y, z, n, R = 0.04, big = 1) {
      for (let j = 0; j < n * k; j++) {
        const i = fh; fh = (fh + 1) % F; const a = rnd(0, 6.283), v = rnd(0.4, 1.9);
        fp[i * 3] = x + Math.cos(a) * R; fp[i * 3 + 1] = y; fp[i * 3 + 2] = z + Math.sin(a) * R; fv[i * 3] = Math.cos(a) * v; fv[i * 3 + 1] = rnd(0.2, 1.3); fv[i * 3 + 2] = Math.sin(a) * v; ft[i] = 0; fr[i] = rnd(0, 6.28); fs[i] = big * rnd(0.55, 1.35);
      }
    },
    /** viewH – висота кадру в метрах біля об'єкта: зблизька іскри й луска тонші */
    update(dt, height, fov, viewH = 1) {
      const fine = Math.max(0.35, Math.min(1, viewH / 0.8));
      fm.uniforms.t.value += dt; fm.uniforms.k.value += (fireK - fm.uniforms.k.value) * Math.min(1, dt * 9); fireK = 0; fire.visible = fm.uniforms.k.value > 0.02;
      mat.uniforms.px.value = height / (2 * Math.tan(fov * Math.PI / 360));
      for (let i = 0; i < N; i++) {
        if (life[i] >= max[i]) { if (size[i]) { size[i] = 0; tint[i * 4 + 3] = 0; } continue; }
        life[i] += dt; const u = Math.min(1, life[i] / max[i]);
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        const dr = Math.exp(-0.9 * dt); vel[i * 3] *= dr; vel[i * 3 + 1] *= dr; vel[i * 3 + 2] *= dr;
        size[i] = s0[i] + (s1[i] - s0[i]) * Math.sqrt(u); tint[i * 4 + 3] = a0[i] * Math.min(1, u * 8) * (1 - u) ** 1.4; misc[i * 2 + 1] += spin[i] * dt;
      }
      aP.needsUpdate = aS.needsUpdate = aT.needsUpdate = aM.needsUpdate = true;
      for (let i = 0; i < M; i++) {
        if (sl[i] > sm[i]) continue; sl[i] += dt;
        if (sl[i] > sm[i]) { iv.setMatrixAt(i, zero); continue; }
        sv[i * 3 + 1] -= 9.8 * dt; for (let q = 0; q < 3; q++) sp[i * 3 + q] += sv[i * 3 + q] * dt;
        if (sp[i * 3 + 1] < floorY) { sp[i * 3 + 1] = floorY; sv[i * 3 + 1] *= -0.35; sv[i * 3] *= 0.6; sv[i * 3 + 2] *= 0.6; }
        V.set(sv[i * 3], sv[i * 3 + 1], sv[i * 3 + 2]); const L = V.length(); O.position.set(sp[i * 3], sp[i * 3 + 1], sp[i * 3 + 2]); O.quaternion.setFromUnitVectors(Z, V.divideScalar(L || 1));
        const w = 1 - sl[i] / sm[i]; O.scale.set(w * fine, w * fine, Math.min(0.14, L * 0.028) * (0.4 + 0.6 * fine) * (reduce ? 0.5 : 1)); O.updateMatrix(); iv.setMatrixAt(i, O.matrix);
      }
      iv.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < F; i++) {
        if (ft[i] > 14) { if (ft[i] < 90) { fl.setMatrixAt(i, zero); ft[i] = 99; } continue; }
        ft[i] += dt; const lo = ledge && fp[i * 3 + 1] > ledge.y - 0.012 && Math.abs(fp[i * 3] - ledge.x) < ledge.hx && Math.abs(fp[i * 3 + 2] - ledge.z) < ledge.hz ? ledge.y + 0.0012 : floorY; if (fp[i * 3 + 1] > lo) { fv[i * 3 + 1] -= 9.8 * dt; for (let q = 0; q < 3; q++) fp[i * 3 + q] += fv[i * 3 + q] * dt; }
        if (fp[i * 3 + 1] < lo) fp[i * 3 + 1] = lo;
        O.position.set(fp[i * 3], fp[i * 3 + 1], fp[i * 3 + 2]); const air = fp[i * 3 + 1] > lo + 0.001; O.rotation.set(air ? ft[i] * 14 : 0, fr[i] + (air ? ft[i] * 9 : 0), 0); O.scale.setScalar((0.3 + 0.7 * fine) * fs[i]); O.updateMatrix(); fl.setMatrixAt(i, O.matrix);
        const h = Math.max(0, 1 - ft[i] / (0.5 + 0.5 * fs[i])), d = 0.022 + 0.02 * (i % 5); fl.setColorAt(i, C.setRGB(d + 1.6 * h * h, d * 0.93 + 0.55 * h ** 4, d * 0.92 + 0.08 * h ** 6));
      }
      fl.instanceMatrix.needsUpdate = true; fl.instanceColor.needsUpdate = true;
    },
    dispose() { fire.geometry.dispose(); fm.dispose(); scene.remove(fire); g.dispose(); mat.uniforms.map.value.dispose(); mat.dispose(); for (const m of [iv, fl]) { m.geometry.dispose(); m.material.dispose(); m.dispose(); } }
  };
}
