// Уламки, пил і пара від удару. Дві сітки-набори на все; поки нічого не сталося, вони невидимі й нічого не коштують.
import * as THREE from 'three';

const G = 9.81, STAY = 15, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color(), STEAM = new THREE.Color(1.75, 2.0, 2.35),   // пара розсіює світло дужче, ніж матова поверхня
  ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const COL = { glass: [0xcfe0e2, 0xb8ccd0, 0xe6eff0], plastic: [0x15171a, 0x24272b, 0x34383c], paint: [0x123f7a, 0x123f7a, 0x5f5a52], amber: [0xffa21f] };

export function createFx({ scene, world, quality }) {
  const low = quality.id === 'low', N = low ? 28 : 56, K = low ? 16 : 32, rnd = Math.random;
  // уламок – неправильний чотирикутник
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, -0.3, 0.45, 0, -0.5, 0.5, 0.06, 0.25, -0.25, 0.02, 0.5], 3)); sg.setIndex([0, 2, 1, 0, 3, 2]); sg.computeVertexNormals();
  const shards = new THREE.InstancedMesh(sg, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.22, metalness: 0.1 }), N); shards.name = 'shards'; shards.frustumCulled = false; shards.castShadow = false; shards.receiveShadow = true; shards.setColorAt(0, C.set(0xffffff)); shards.instanceColor.setUsage(THREE.DynamicDrawUsage);
  const s = Array.from({ length: N }, () => ({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, a: 0, b: 0, c: 0, wa: 0, wb: 0, k: 0, t: 0, rest: false, floor: 0 })); let nextS = 0, nextP = 0, alive = 0, puffs = 0;
  // клуб пилу чи пари: м'яке коло, освітлене сценою
  const fade = new THREE.InstancedBufferAttribute(new Float32Array(K), 1), pg = new THREE.PlaneGeometry(1, 1); pg.setAttribute('fade', fade); fade.setUsage(THREE.DynamicDrawUsage); const nn = pg.attributes.normal; for (let i = 0; i < 4; i++) nn.setXYZ(i, 0, 1, 0);
  const pm = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
  pm.onBeforeCompile = q => {
    q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute float fade;varying vec3 vPf;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPf=vec3(uv*2.-1.,fade);').replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.);').replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal=normalMatrix*vec3(0.,1.,0.);');
    q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPf;float pfH(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float pfN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(pfH(i),pfH(i+vec2(1,0)),f.x),mix(pfH(i+vec2(0,1)),pfH(i+vec2(1,1)),f.x),f.y);}')
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat pr=length(vPf.xy),pq=pfN(vPf.xy*2.3+vPf.z*3.)*.6+pfN(vPf.xy*5.1-vPf.z*2.)*.4;diffuseColor.a*=vPf.z*smoothstep(1.,.10,pr+.55*pq)*(.35+.9*pq);')
      .replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;');
  };
  pm.customProgramCacheKey = () => 'tkPuff';
  const cloud = new THREE.InstancedMesh(pg, pm, K); cloud.name = 'puffs'; cloud.frustumCulled = false; cloud.castShadow = cloud.receiveShadow = false; cloud.renderOrder = 6; cloud.setColorAt(0, C.set(0xffffff));
  const p = Array.from({ length: K }, () => ({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 0, dr: 0, t: 0, T: 1, a: 0, spin: 0 })); let steamT = 0, warm = 6;   // перші кадри сітки порожні, але видимі: відеокарта готує їх до гри, а не в мить удару
  for (const m of [shards, cloud]) { for (let i = 0; i < m.count; i++) m.setMatrixAt(i, ZERO); scene.add(m); }
  const floorAt = (x, z) => world.heightAt(x, z) + 0.012, view = new THREE.Frustum(), VP = new THREE.Matrix4(); let eye = null;

  const fx = {
    shards, cloud,
    /** Розсип: n уламків матеріалу kind з точки (x, y, z); летять уздовж (vx, vz) і врізнобіч */
    burst(kind, n, x, y, z, vx, vz, spread = 1.6) {
      const col = COL[kind]; if (low) n = Math.ceil(n / 2);
      for (let i = 0; i < n; i++) { const k = nextS, q = s[k]; nextS = (nextS + 1) % N; q.on = true; q.rest = false; q.t = 0; q.x = x + (rnd() - 0.5) * 0.4; q.y = y + (rnd() - 0.5) * 0.25; q.z = z + (rnd() - 0.5) * 0.4; q.vx = vx * (0.3 + 0.8 * rnd()) + (rnd() - 0.5) * spread * 2; q.vz = vz * (0.3 + 0.8 * rnd()) + (rnd() - 0.5) * spread * 2; q.vy = 0.6 + rnd() * 2.2; q.a = rnd() * 6; q.b = rnd() * 6; q.c = rnd() * 6; q.wa = (rnd() - 0.5) * 24; q.wb = (rnd() - 0.5) * 24; q.k = (kind === 'glass' ? 0.022 : 0.05) * (0.6 + 1.3 * rnd() * rnd()); q.floor = floorAt(q.x, q.z); shards.setColorAt(k, C.set(col[rnd() * col.length | 0])); }
      shards.instanceColor.needsUpdate = true; shards.visible = true;
    },
    /** Клуб: пил біля землі або пара. a – густота */
    puff(x, y, z, vx, vy, vz, r, a, T, color) { const k = nextP, q = p[k]; nextP = (nextP + 1) % K; q.on = true; q.x = x; q.y = y; q.z = z; q.vx = vx; q.vy = vy; q.vz = vz; q.r = r; q.dr = r * 1.6; q.t = 0; q.T = T; q.a = a; q.spin = rnd() * 6; cloud.setColorAt(k, C.set(color)); cloud.instanceColor.needsUpdate = true; cloud.visible = true; },
    dust(x, y, z, k) { const n = low ? 3 : 6; for (let i = 0; i < n; i++) fx.puff(x + (rnd() - 0.5) * 0.8, y + rnd() * 0.4, z + (rnd() - 0.5) * 0.8, (rnd() - 0.5) * 1.6, 0.35 + rnd() * 0.5, (rnd() - 0.5) * 1.6, 0.40 + 0.45 * k, 0.12 + 0.16 * k, 1.3 + rnd(), 0x8b8880); },
    /** Пара з радіатора: (x, y, z) – решітка у світі, v – швидкість машини, dim – слабша, щоб не заступала дорогу з кабіни */
    steam(dt, x, y, z, vx, vz, dim) { steamT -= dt; if (steamT > 0) return; steamT = low ? 0.26 : 0.11; fx.puff(x + (rnd() - 0.5) * 0.5, y, z + (rnd() - 0.5) * 0.15, vx * 0.55 + (rnd() - 0.5) * 0.3, 0.9 + rnd() * 0.5, vz * 0.55 + (rnd() - 0.5) * 0.3, 0.13 + rnd() * 0.08, dim ? 0.10 : 0.30, 1.5 + rnd() * 0.9, STEAM); },
    /** Камера цього кадру: клуби повертаються до неї, а уламки не зникають у неї на очах */
    look(camera) { eye = camera; },
    update(dt) {
      if (warm && --warm) return;
      if (!shards.visible && !cloud.visible) return;
      if (eye) view.setFromProjectionMatrix(VP.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse));
      if (shards.visible) {
        alive = 0; let moved = false;
        for (let i = 0; i < N; i++) {
          const q = s[i]; if (!q.on) continue; q.t += dt; alive++;
          if (!q.rest) { q.vy -= G * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.a += q.wa * dt; q.b += q.wb * dt; if (q.y < q.floor) { q.floor = floorAt(q.x, q.z); q.y = q.floor; if (q.vy < -0.9) { q.vy *= -0.28; q.vx *= 0.55; q.vz *= 0.55; q.wa *= 0.5; q.wb *= 0.5; } else { q.rest = true; q.a = (rnd() - 0.5) * 0.25; q.b = (rnd() - 0.5) * 0.25; } } moved = true; shards.setMatrixAt(i, M.compose(P.set(q.x, q.y, q.z), Q.setFromEuler(E.set(q.a, q.c, q.b)), S.setScalar(q.k))); }
          else if (q.t > STAY) { const far = eye ? (q.x - eye.position.x) ** 2 + (q.z - eye.position.z) ** 2 : 1e9; if (far > 3600 || !eye || !view.containsPoint(P.set(q.x, q.y, q.z))) { q.on = false; alive--; shards.setMatrixAt(i, ZERO); moved = true; } }
        }
        if (moved) shards.instanceMatrix.needsUpdate = true; if (!alive) shards.visible = false;
      }
      if (cloud.visible) {
        puffs = 0; for (let i = 0; i < K; i++) { const q = p[i]; if (!q.on) continue; q.t += dt; if (q.t >= q.T) { q.on = false; cloud.setMatrixAt(i, ZERO); fade.setX(i, 0); continue; } puffs++; const f = q.t / q.T, d = Math.exp(-1.6 * dt); q.vx *= d; q.vz *= d; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const r = (q.r + q.dr * f) * 2; fade.setX(i, q.a * Math.min(1, f * 7) * (1 - f) ** 1.3); if (eye) Q.copy(eye.quaternion); cloud.setMatrixAt(i, M.compose(P.set(q.x, q.y, q.z), Q, S.setScalar(r))); }
        cloud.instanceMatrix.needsUpdate = true; fade.needsUpdate = true; if (!puffs) cloud.visible = false;
      }
    },
    clear() { for (let i = 0; i < N; i++) { s[i].on = false; shards.setMatrixAt(i, ZERO); } for (let i = 0; i < K; i++) { p[i].on = false; cloud.setMatrixAt(i, ZERO); fade.setX(i, 0); } shards.instanceMatrix.needsUpdate = cloud.instanceMatrix.needsUpdate = fade.needsUpdate = true; shards.visible = cloud.visible = false; },
    get count() { return shards.visible ? alive : 0; },
    dispose() { for (const m of [shards, cloud]) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); m.dispose(); } }
  };
  return fx;
}
