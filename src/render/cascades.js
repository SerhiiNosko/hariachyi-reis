// Каскадні тіні сонця: три карти довкола камери. Крок 1 – латка шейдерів three (діє, лише коли в сцені рівно три тіні напрямленого світла),
// крок 2 – підгонка карт: сітка текселів стоїть на місці, тож краї тіней не тремтять, коли камера рухається.
import * as THREE from 'three';

const C = THREE.ShaderChunk, three = (s, a, b) => { if (!s.includes(a)) throw new Error('three змінив шейдер тіней: ' + a.slice(0, 60)); return s.replace(a, b); };
const ON = 'defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS == 3 )';
C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.replace(/#endif\s*$/, `
	#if NUM_DIR_LIGHT_SHADOWS == 3
	float cascadeEdge( vec3 c ) { vec2 e = abs( c.xy - 0.5 ); return c.z > 1.0 ? 0.0 : smoothstep( 0.496, 0.44, max( e.x, e.y ) ); }
	float cascadeShadow() {
		float s = 1.0, left = 1.0, k = cascadeEdge( vDirectionalShadowCoord[ 0 ].xyz );
		if ( k > 0.0 ) { s = getShadow( directionalShadowMap[ 0 ], directionalLightShadows[ 0 ].shadowMapSize, 1.0, directionalLightShadows[ 0 ].shadowBias, 1.0, vDirectionalShadowCoord[ 0 ] ) * k; left -= k; } else s = 0.0;
		if ( left > 0.001 ) { k = cascadeEdge( vDirectionalShadowCoord[ 1 ].xyz ) * left; if ( k > 0.0 ) { s += getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, 1.0, directionalLightShadows[ 1 ].shadowBias, 1.0, vDirectionalShadowCoord[ 1 ] ) * k; left -= k; } }
		if ( left > 0.001 ) { k = cascadeEdge( vDirectionalShadowCoord[ 2 ].xyz ) * left; if ( k > 0.0 ) { s += getShadow( directionalShadowMap[ 2 ], directionalLightShadows[ 2 ].shadowMapSize, 1.0, directionalLightShadows[ 2 ].shadowBias, 1.0, vDirectionalShadowCoord[ 2 ] ) * k; left -= k; } }
		return s + left;
	}
	#endif
#endif
`);
{ // світить лише перше світло; два інших існують заради своїх карт
  let s = C.lights_fragment_begin; const a = s.indexOf('directionalLight = directionalLights[ i ];'), b = s.indexOf('#pragma unroll_loop_end', a), body = s.slice(a, b), end = body.lastIndexOf('}');
  let q = three(body.slice(0, end), 'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ]', `#if NUM_DIR_LIGHT_SHADOWS == 3\n\t\tdirectLight.color *= ( directLight.visible && receiveShadow ) ? cascadeShadow() : 1.0;\n\t\t#else\n\t\tdirectLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ]`);
  q = q.replace(/(getShadow\( directionalShadowMap\[ i \][^;]*;)/, '$1\n\t\t#endif');
  C.lights_fragment_begin = s.slice(0, a) + `#if !( ${ON} ) || ( UNROLLED_LOOP_INDEX == 0 )\n\t\t` + q + '\n\t\t#endif\n\t' + body.slice(end) + s.slice(b);
}

/** Сонце просто неба – напрямлене світло групи world. У цеху своє світло, там каскади не потрібні. */
export function findSun(scene) { const root = scene.children.find(q => q.name === 'world'); return root?.children.find(q => q.isDirectionalLight) ?? null; }

const FAR = [26, 92, 330], EVERY = [1, 1, 4], DEPTH = 460;
export function createCascades(size) {
  const ax = new THREE.Vector3(), ay = new THREE.Vector3(), az = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), f = new THREE.Vector3(), c = new THREE.Vector3(), o = new THREE.Vector3(), eye = new THREE.Vector3(), last = new THREE.Vector3(1e9, 0, 0), look = new THREE.Vector3();
  let scene = null, rig = null, n = 0;
  /** Світ у сцені замінили (переїзд між регіонами): старе сонце тримало б його геометрію, тож допоміжні світла й карти тіней прибираємо */
  function drop(s, old) { old.lights.forEach((l, i) => { if (i) s.remove(l, l.target); l.shadow.dispose(); }); delete s.userData.cascades; }
  function attach(s) {
    if (s === scene && rig && rig.sun.parent?.parent === s) return rig; scene = s; rig = s.userData.cascades ?? null;
    if (rig) { if (rig.sun.parent?.parent === s) return rig; drop(s, rig); rig = null; }
    const sun = findSun(s); if (!sun) return null;
    const lights = [sun]; for (let i = 1; i < 3; i++) { const l = new THREE.DirectionalLight(0xffffff, 0); l.name = 'каскад ' + i; l.castShadow = true; s.add(l, l.target); lights.push(l); }
    lights.forEach(l => { l.shadow.mapSize.set(size, size); l.shadow.autoUpdate = false; l.shadow.needsUpdate = true; }); n = 0; last.set(1e9, 0, 0);
    return rig = s.userData.cascades = { sun, lights, r: [0, 0, 0], grid: lights.map(() => ({ t: 0, u: 0, v: 0, o: new THREE.Vector3() })) };
  }
  /** Перед кадром: розставити карти. Дальня оновлюється раз на чотири кадри, але одразу – якщо камера стрибнула. */
  function fit(s, camera) {
    if (!attach(s)) return false; const { sun, lights } = rig;
    az.copy(sun.position).sub(sun.target.position).normalize(); ax.crossVectors(UP, az).normalize(); ay.crossVectors(az, ax);
    camera.updateMatrixWorld(); eye.setFromMatrixPosition(camera.matrixWorld); f.set(0, 0, -1).transformDirection(camera.matrixWorld);
    const cut = eye.distanceToSquared(last) > 64 || f.dot(look) < 0.93; last.copy(eye); look.copy(f);
    // кут огляду – сходинками: інакше розмір текселя плив би разом із «наїздом» камери
    const fov = camera.fov <= 30 ? 30 : camera.fov <= 60 ? 60 : 75, k = Math.tan(fov * Math.PI / 360) * Math.hypot(1, Math.max(1, Math.ceil(camera.aspect * 4) / 4)), k2 = k * k;
    for (let i = 0; i < 3; i++) {
      const l = lights[i], sh = l.shadow; if (!cut && n % EVERY[i] !== (i === 2 ? 1 : 0) && n > 2) continue;
      const near = i ? FAR[i - 1] * 0.8 : 0, far = FAR[i], d = k2 >= (far - near) / (far + near) ? far : 0.5 * (far + near) * (1 + k2), r = Math.ceil(d === far ? far * k : Math.hypot(far - d, far * k)), t = 2 * r / size;
      const g = rig.grid[i]; c.copy(eye).addScaledVector(f, d);
      // опорна точка сітки – поруч: сонце повертається щокадру, і далека опора зсувала б тексели. Зміна опори фазу зберігає.
      o.set(Math.round(c.x / 64) * 64, 0, Math.round(c.z / 64) * 64); if (g.t !== t) { g.t = t; g.u = g.v = 0; g.o.copy(o); } else if (!g.o.equals(o)) { g.o.sub(o); g.u = (g.u + g.o.dot(ax)) % t; g.v = (g.v + g.o.dot(ay)) % t; g.o.copy(o); }
      c.sub(o); const u = Math.round((c.dot(ax) - g.u) / t) * t + g.u, v = Math.round((c.dot(ay) - g.v) / t) * t + g.v, w = c.dot(az);
      l.target.position.copy(o).addScaledVector(ax, u).addScaledVector(ay, v).addScaledVector(az, w); l.position.copy(l.target.position).addScaledVector(az, DEPTH);
      const q = sh.camera; if (rig.r[i] !== r) { rig.r[i] = r; q.left = q.bottom = -r; q.right = q.top = r; q.near = 1; q.far = DEPTH + r + 60; q.updateProjectionMatrix(); sh.normalBias = t * 1.1; sh.bias = -(0.015 + t * 0.35) / q.far; }
      sh.needsUpdate = true;
    }
    n++; return true;
  }
  return { attach, fit };
}
