// Трава, бур'яни й стерня навколо фокуса (комірки 12 м оновлюються по кілька за кадр) та ряди соняшнику й кукурудзи.
import * as THREE from 'three';
import { U, onlyOwnMaterial, worldMat } from './shared.js';
import { cropAtlas, grassAtlas } from './leaves.js';
import { CROP } from './fields.js';
import { rng, noise2 } from './noise.js';
import { DITHER, MATTE } from './trees.js';
import { COMMON } from './ground.js';

const skipOther = m => { let s = null; m.onBeforeRender = (r, sc, c, g, mt) => { if (mt !== m.material) { s = g.instanceCount; g.instanceCount = 0; } }; m.onAfterRender = (r, sc, c, g) => { if (s !== null) { g.instanceCount = s; s = null; } }; return m; };
const LOD_A = (w, h, k) => `vec2 lq=vMapUv*vec2(${w}.,${h}.);vec2 ldx=dFdx(lq),ldy=dFdy(lq);diffuseColor.a*=1.+max(0.,.5*log2(max(dot(ldx,ldx),dot(ldy,ldy))))*${k};`;

export function createGrass({ quality, roads, terrain, land, root }) {
  const { field } = roads.fields, { shore } = roads.rivers;
  // few – вбудована карта на «Середній»: трава на комірку ближче, і в пучку дві картки, а не три
  const id = quality.id, few = !!quality.light && id === 'medium', C = 12, R = id === 'high' ? 6 : id === 'low' ? 2 : few ? 3 : 4, PER = id === 'high' ? 640 : id === 'low' ? 136 : 400, side = 2 * R + 1, N = side * side * PER, RAD = (R + 0.4) * C, atlas = grassAtlas();
  // пучок: дві навхрест поставлені картки, трохи розхилені вгорі
  const p = [], uv = [], ix = []; for (const [a, k] of id === 'low' || few ? [[0.2, 0.16], [1.75, 0.16]] : [[0.2, 0.2], [1.3, -0.2], [2.35, 0.2]]) { const c = Math.cos(a), s = Math.sin(a), b = p.length / 3; for (const [x, y] of [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]]) { p.push(c * x - s * (y * k + k * 0.5), y, s * x + c * (y * k + k * 0.5)); uv.push(x + 0.5, y); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
  const aP = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage), aQ = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aP', aP); g.setAttribute('aQ', aQ); g.instanceCount = N; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  const mat = worldMat({ map: atlas, alphaTest: 0.38, side: THREE.DoubleSide, roughness: 1 }, {
    vPars: 'attribute vec4 aP,aQ; varying float vH,vTy; varying vec2 vG;', vNormal: 'objectNormal=vec3(0.,1.,0.);',
    vBegin: `{float d=distance(aP.xz,cameraPosition.xz),k=smoothstep(${RAD.toFixed(1)},${(RAD * 0.72).toFixed(1)},distance(aP.xz,uFocus.xz))*step(.001,aQ.x);float c=cos(aQ.z),s=sin(aQ.z);vec3 q=vec3(position.x*c-position.z*s,position.y,position.x*s+position.z*c)*vec3(aQ.x,aQ.y*k,aQ.x);
      float w=position.y*position.y*aQ.y;q.xz+=uWind*w*(.16+.13*sin(uTime*2.1+aP.x*.35+aP.z*.27)+.05*sin(uTime*5.3+aP.x*1.7));transformed=aP.xyz+q;vH=position.y;vTy=aQ.w;vG=aP.xz;}
      #ifdef USE_MAP
      vMapUv=(vMapUv*vec2(.99,.985)+vec2(.005,.004)+vec2(mod(aQ.w,2.),1.-floor(aQ.w*.5+.01)))*.5;
      #endif`,
    fPars: `varying float vH,vTy; varying vec2 vG; ${DITHER}${COMMON}`,
    fColor: `${LOD_A(2048, 1024, '.34')}${id === 'high' ? '' : 'if(diffuseColor.a<.38)discard;'}{float dry;vec3 gc=grassCol(vG,dry),t=diffuseColor.rgb;float lum=dot(t,vec3(.3,.59,.11)),sat=max(t.r,max(t.g,t.b))-min(t.r,min(t.g,t.b));vec3 m=gc*clamp(lum/(vTy<.5?.11:vTy<1.5?.27:.13),.35,1.9);{float pt=texture2D(uNoise,vG/43.+.37).g*.7+texture2D(uNoise,vG/11.3).g*.3;m=mix(m,dot(m,vec3(.34))*vec3(1.16,1.06,.6),.34)*mix(.76,1.16,smoothstep(.32,.66,pt));}float flower=step(1.5,vTy)*step(vTy,2.5)*smoothstep(.2,.34,max(sat,lum));diffuseColor.rgb=mix(m,t,max(flower*.8,vTy>2.5?.4:.16))*mix(.5,1.08,smoothstep(0.,.8,vH))*mix(1.,.72,uWet);}`,
    fSpec: MATTE, fNormal: 'normal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);',
    fOut: `{vec3 vd=normalize(vWP-cameraPosition);float bl=pow(max(dot(vd,uSunDir),0.),3.);outgoingLight+=diffuseColor.rgb*uSunCol*bl*1.1*vH*cloudShade(vWP);}`
  });
  if (few) mat.defines.SHADE_FEW = '';      // render/shade.js: 4 вибірки тіні замість 16
  if (id === 'low') mat.defines.TREE_SHADE = '';      // проста тінь дерев: trees.js
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.receiveShadow = quality.shadows; mesh.renderOrder = 1; root.add(skipOther(mesh));

  // ── комірки ──
  const slotX = new Int32Array(side * side).fill(1 << 30), slotZ = new Int32Array(side * side).fill(1 << 30), f = {}, queue = []; let cx = 1 << 30, cz = 1 << 30;
  const mod = (a, n) => ((a % n) + n) % n;
  /** Смуга під майбутнє розширення дороги (map.wide): дерев тут немає, а трава росте, доки не прийде асфальт */
  const spare = (x, z) => roads.reserved(x, z, 0) && !roads.onExit(x, z, 1.5) && !roads.reserve.some(q => (q.x - x) ** 2 + (q.z - z) ** 2 < q.r * q.r);
  function fill(ci, cj) {
    const k = mod(cj, side) * side + mod(ci, side); slotX[k] = ci; slotZ[k] = cj; const r = rng((ci * 73856093) ^ (cj * 19349663)), A = aP.array, Q = aQ.array; const rx = (ci + 0.5) * C, rz = (cj + 0.5) * C, rd0 = roads.nearestRing(rx, rz, 90), closeRoad = rd0 ? rd0.dist : 90, sett = land.settled(rx, rz), grove = Math.max(land.wood(rx, rz, 0), land.forest(rx, rz)) > 0.55;
    for (let i = 0; i < PER; i++) {
      const o = (k * PER + i) * 4, x = (ci + r()) * C, z = (cj + r()) * C, u = r(), v = r(), w = r(); let sx = 0, sy = 0, ty = 0; const kind = roads.surfaceKind(x, z);
      if (kind === 'grass') {
        const q = closeRoad < 40 ? roads.nearestRing(x, z, 40) : null; if (q && (q.dist < 6.5 || q.dist < 9 && roads.bridgeAt(q.s))) { Q[o] = 0; continue; } const d = q ? q.dist : 60, n = noise2(x / 9, z / 9, 61) * 0.5 + 0.5; field(x, z, f);
        const verge = d < 21 || f.edge < 4.6 || f.type === CROP.meadow || sett > 0.5 || grove;
        if (verge) { if (u < 0.55 + 0.7 * n) { ty = v < 0.56 ? 0 : v < 0.93 ? 1 : v < 0.955 + 0.02 * n ? 2 : 3; const tall = (d > 9 && d < 24 ? 1 : 0.7) * (sett > 0.5 ? 0.62 : 1); sy = (ty === 3 ? 0.62 + 0.45 * w : ty === 2 ? 0.44 + 0.3 * w : 0.32 + 0.34 * w) * tall * (0.6 + 0.7 * n); sx = 0.95 + 0.6 * w; } }
        else if (f.type === CROP.stubble) { ty = 1; sy = 0.12 + 0.12 * w; sx = 0.5 + 0.3 * w; }
        else if (f.type === CROP.rape) { ty = 0; sy = 0.16 + 0.12 * w; sx = 0.4 + 0.3 * w; }
        else if (f.type !== CROP.plough && u < 0.3) { ty = 2; sy = 0.2 + 0.2 * w; sx = 0.4; }
      } else if (kind === 'shoulder' && u < 0.3) { const q = roads.nearestRing(x, z, 12); if (!q || (q.dist > 5.5 && !roads.bridgeAt(q.s) && !roads.walkAt(q.s, Math.sign(q.lat) * Math.max(6.4, q.dist)))) {      // поруч тротуар – отже до бордюру асфальт
        ty = v < 0.5 ? 0 : 1; sy = 0.1 + 0.16 * w; sx = 0.36 + 0.3 * w; } }
      if (sx) { const y = terrain.heightAt(x, z); if (shore(x, z) < 1.5 || (land.held(x, z, -8) && !spare(x, z))) sx = 0; A[o] = x; A[o + 1] = y - 0.03; A[o + 2] = z; }
      Q[o] = sx; Q[o + 1] = sy; Q[o + 2] = u * 6.283; Q[o + 3] = ty;
    }
    aP.addUpdateRange(k * PER * 4, PER * 4); aQ.addUpdateRange(k * PER * 4, PER * 4);
  }
  function update(focus) {
    const i = Math.floor(focus.x / C), j = Math.floor(focus.z / C), jump = Math.abs(i - cx) + Math.abs(j - cz) > 3;
    if (i !== cx || j !== cz) { cx = i; cz = j; queue.length = 0; for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) { const k = mod(j + b, side) * side + mod(i + a, side); if (slotX[k] !== i + a || slotZ[k] !== j + b) queue.push(i + a, j + b); } }
    if (!queue.length) return; aP.clearUpdateRanges(); aQ.clearUpdateRanges(); let n = jump ? 1e9 : id === 'high' ? 3 : 2; while (queue.length && n--) { const b = queue.pop(), a = queue.pop(); fill(a, b); } aP.needsUpdate = aQ.needsUpdate = true;
  }
  return { mesh, update, dispose() { atlas.dispose(); } };
}

/** Де стоїть фура: рослини всередині цих коробок не малюємо, інакше стебла проходять крізь кабіну. Картка ряду довша за машину завширшки, тож зрізаємо за пікселем, а не за вершиною */
const HOLE = `uniform vec4 uCut[2]; uniform vec2 uCutH[2]; bool cropCut(vec2 p){for(int i=0;i<2;i++){vec2 d=p-uCut[i].xy,q=vec2(d.x*uCut[i].w-d.y*uCut[i].z,d.x*uCut[i].z+d.y*uCut[i].w);if(abs(q.x)<uCutH[i].x&&abs(q.y)<uCutH[i].y)return true;}return false;}`;
export function createCrops({ quality, crops, root }) {
  const cut = { uCut: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uCutH: { value: [new THREE.Vector2(-1, -1), new THREE.Vector2(-1, -1)] } };
  const hide = (i, b) => { if (!b) return void cut.uCutH.value[i].set(-1, -1); cut.uCut.value[i].set(b.x, b.z, Math.sin(b.heading), Math.cos(b.heading)); cut.uCutH.value[i].set(b.hw + 0.06, b.hl + 0.06); };
  const atlas = cropAtlas(), CELL = 320, cells = new Map(), { n, d } = crops, all = [];
  const g0 = new THREE.PlaneGeometry(1, 1).translate(0.5, 0.5, 0), T = 0.32;
  const mat = worldMat({ map: atlas, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 1 }, {
    vPars: 'attribute vec4 aP; attribute vec3 aQ; varying float vH,vD,vN; varying vec2 vG;', vNormal: 'objectNormal=vec3(0.,1.,0.);',
    vBegin: `float cw=fract(aQ.x-1e-4)+1e-4,cs=floor(aQ.x*.5)*cw;{float hh=aQ.y>.5?2.35:1.85;vec3 a=vec3(aP.x+${Math.cos(T).toFixed(5)}*4.2*cw*position.x,mix(aP.y,aP.w,position.x),aP.z+${Math.sin(T).toFixed(5)}*4.2*cw*position.x);vH=position.y;vD=distance(a,cameraPosition);
      float hs=hh*(.92+.16*aQ.z);a.y+=position.y*hs-.05;a.xz+=uWind*position.y*position.y*(.05+.06*sin(uTime*1.6+a.x*.4+a.z*.3));a.xz+=(position.y-.5)*vec2(-${Math.sin(T).toFixed(4)},${Math.cos(T).toFixed(4)})*(aQ.z-.5)*.35;transformed=a;vG=a.xz;vN=aQ.z;}
      #ifdef USE_MAP
      vMapUv=vec2(vMapUv.x*cw+cs+aQ.z*7.,vMapUv.y*.496+.002+(aQ.y>.5?0.:.5));
      #endif`,
    fPars: `varying float vH,vD,vN; varying vec2 vG; ${DITHER}${HOLE}`,
    fColor: `if(cropCut(vWP.xz))discard;${LOD_A(1024, 1024, '.28')}${quality.id === 'high' ? '' : 'if(diffuseColor.a<.4)discard;'}{float b=texture2D(uNoise,vG/17.).g;diffuseColor.rgb*=mix(.46,1.05,smoothstep(0.,.75,vH))*mix(.78,1.1,b)*mix(1.,.75,uWet);}`,
    fSpec: MATTE, fNormal: '{vec3 f=normalize(cameraPosition-vWP);normal=normalize((viewMatrix*vec4(f.x*.45,.9,f.z*.45,0.)).xyz);}',
    fOut: `{vec3 vd=normalize(vWP-cameraPosition);float bl=pow(max(dot(vd,uSunDir),0.),3.);outgoingLight+=diffuseColor.rgb*uSunCol*(bl*1.3+.1)*vH*cloudShade(vWP);}`
  }, cut);
  if (quality.light && quality.id === 'medium') mat.defines.SHADE_FEW = '';
  for (let i = 0; i < n; i++) { const k = Math.floor(d[i * 7] / CELL) + ',' + Math.floor(d[i * 7 + 2] / CELL); (cells.get(k) ?? cells.set(k, []).get(k)).push(i); }
  for (const list of cells.values()) {
    const g = new THREE.InstancedBufferGeometry(); g.index = g0.index; for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, g0.attributes[k]); g.instanceCount = list.length; const a = new Float32Array(list.length * 4), b = new Float32Array(list.length * 3), box = new THREE.Box3(), v = new THREE.Vector3();
    list.forEach((i, q) => { const o = i * 7; a.set([d[o], d[o + 1], d[o + 2], d[o + 3]], q * 4); b.set([d[o + 6], d[o + 4], d[o + 5]], q * 3); box.expandByPoint(v.set(d[o], d[o + 1], d[o + 2])); }); box.expandByScalar(5);
    g.setAttribute('aP', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aQ', new THREE.InstancedBufferAttribute(b, 3)); g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; m.receiveShadow = quality.shadows; all.push(m); root.add(skipOther(m));
  }
  return { /** box, trailer – коробки тягача й причепа { x, z, heading, hw, hl }; без них нічого не зрізаємо */
    update(focus, box, trailer) { hide(0, box); hide(1, trailer); for (const m of all) { const s = m.geometry.boundingSphere; m.visible = Math.hypot(s.center.x - focus.x, s.center.z - focus.z) - s.radius < quality.viewDist * 0.75; } }, dispose() { atlas.dispose(); g0.dispose(); } };
}
