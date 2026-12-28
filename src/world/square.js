// Майдан Свободи: мощення обабіч дороги, круглий сквер із фонтаном, дуга ліхтарів і прапор. Розміри – з моделі користувача (roads.plazas ← map.js).
import * as THREE from 'three';
import { COMMON, PAINT, WETGL } from './ground.js';
import { T } from './surfaces.js';
import { hash2 } from './noise.js';
import { worldMat } from './shared.js';

const STEP = 4, conc = { tex: T.concrete, rough: 0.95, scale: 3 }, stone = { tex: T.concrete, rough: 0.7, scale: 2.4 }, zinc = { rough: 0.42, metal: 0.7 }, wood = { tex: T.wood, rough: 0.8, scale: 1.2 };

/** Мощення площі: прямокутник перед спорудою й круг, без коридору дороги, рівно на висоті бордюру; за краєм – пологий укіс, як у дворах */
export function buildPlazaGeometry(roads, p) {
  const pos = [], nor = [], idx = [], y = p.y + roads.paveY, K = roads.plazaSkirt, o = {}, W = roads.walkEdge, E = 1e-6;
  const v = (u, w, yy, nu = 0, nw = 0) => { const q = p.world(u, w), l = Math.hypot(nu, 1, nw); pos.push(q.x, yy, q.z); nor.push((p.ux * nu + p.vx * nw) / l, 1 / l, (p.uz * nu + p.vz * nw) / l); return pos.length / 3 - 1; };
  const tri = (a, b, c) => { const ax = pos[3 * a], az = pos[3 * a + 2], ux = pos[3 * b] - ax, uz = pos[3 * b + 2] - az, vx = pos[3 * c] - ax, vz = pos[3 * c + 2] - az, k = uz * vx - ux * vz; if (Math.abs(k) > 1e-7) k > 0 ? idx.push(a, b, c) : idx.push(a, c, b); }, quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); };
  // краї коридору дороги (lat = ±W) у рамці площі: де вони перетинають рядок w
  const edges = [1, -1].map(side => { const L = []; for (let d = -p.half - 60; d <= p.half + 60; d += 1) { roads.at(p.s + d, side * W, o); const q = roads.plazaLocal(p, o.x, o.z); L.push([q.u, q.v]); } return L; });
  const cross = (L, w) => { for (let i = 0; i + 1 < L.length; i++) { const [a, b] = [L[i], L[i + 1]]; if ((a[1] - w) * (b[1] - w) <= 0 && a[1] !== b[1]) return a[0] + (b[0] - a[0]) * (w - a[1]) / (b[1] - a[1]); } return 1e6; };
  const gap = w => { const a = cross(edges[0], w), b = cross(edges[1], w); return a < b ? [a, b] : [b, a]; }, width = (w, round) => (round ? Math.sqrt(Math.max(0, p.r * p.r - w * w)) : p.hw);
  /** Мощені відрізки рядка w: [[u0, u1], …], другого може не бути */
  const row = (w, round) => { const h = width(w, round), [a, b] = gap(w); return [[-h, Math.max(-h, Math.min(h, a))], [Math.min(h, Math.max(-h, b)), h]]; };
  const band = (w0, w1, round) => {
    const cuts = [w0, w1]; for (let w = w0 + STEP / 2; w < w1; w += STEP / 2) cuts.push(w); cuts.sort((a, b) => a - b);
    // рядок точно там, де край дороги входить у межу площі: інакше кут мощення зріже
    for (let i = 0; i + 1 < cuts.length; i++) for (const k of [0, 1]) for (const e of [-1, 1]) { const f = w => gap(w)[k] - e * width(w, round); let a = cuts[i], b = cuts[i + 1]; if (b - a < 0.01 || f(a) * f(b) >= 0) continue; const s = f(a); for (let q = 0; q < 30; q++) { const m = (a + b) / 2; f(m) * s > 0 ? a = m : b = m; } if (b - cuts[i] > 0.005 && cuts[i + 1] - b > 0.005) { cuts.splice(i + 1, 0, b); break; } }
    for (let i = 0; i + 1 < cuts.length; i++) { const A = row(cuts[i], round), B = row(cuts[i + 1], round); for (const k of [0, 1]) { const [a0, a1] = A[k], [b0, b1] = B[k]; if (a1 - a0 < E && b1 - b0 < E) continue; const m = Math.max(1, Math.ceil(Math.max(a1 - a0, b1 - b0) / 60)), f = (q0, q1, t) => q0 + (q1 - q0) * t; for (let j = 0; j < m; j++) quad(v(f(a0, a1, j / m), cuts[i], y), v(f(a0, a1, (j + 1) / m), cuts[i], y), v(f(b0, b1, (j + 1) / m), cuts[i + 1], y), v(f(b0, b1, j / m), cuts[i + 1], y)); } }
  };
  band(-p.r, p.front, true); band(p.front, p.back, false);
  // укіс: межа площі дрібним кроком, без тих місць, де її перетинає дорога
  const far = (u, w) => { const q = p.world(u, w), r = roads.nearestRing(q.x, q.z, W + 12); return !r || r.dist >= W - 0.02; }, A0 = Math.asin(p.front / p.r), H = p.hw, C = Math.cos(A0) * p.r;
  const skirt = (len, at) => { const m = Math.ceil(len / 0.75); let q = null; for (let i = 0; i <= m; i++) { const [u, w, a, b] = at(i / m); let k0 = 0, k1 = K; while (k0 < K && !far(u + a * k0, w + b * k0)) k0 += 0.05; while (k1 > k0 && !far(u + a * k1, w + b * k1)) k1 -= 0.05; if (k1 <= k0) { q = null; continue; } const r = [k0, k1].map(k => v(u + a * k, w + b * k, y - k * roads.plazaFall, a * 0.4, b * 0.4)); if (q) quad(q[0], q[1], r[1], r[0]); q = r; } }, mix = (a, b, t) => a + (b - a) * t;
  skirt(2 * H, t => [mix(-H, H, t), p.back, t === 0 ? -1 : t === 1 ? 1 : 0, 1]);
  for (const e of [-1, 1]) { skirt(p.back - p.front, t => [e * H, mix(p.front, p.back, t), e, t === 0 ? -1 : t === 1 ? 1 : 0]); skirt(H - C, t => [e * mix(C, H, t), p.front, t === 1 ? e : 0, -1]); }
  skirt((Math.PI + 2 * A0) * p.r, t => { const a = A0 - (Math.PI + 2 * A0) * t; return [Math.cos(a) * p.r, Math.sin(a) * p.r, Math.cos(a), Math.sin(a)]; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); g.computeBoundingSphere(); return g;
}

/** Бруківка: ряди каменю, світлі промені й кільця від центру майдану, газон у колі з доріжками */
export function plazaMaterial(p, shadow) {
  return worldMat({ roughness: 0.85 }, {
    fPars: `uniform vec4 uSq; uniform vec2 uSqC; float gGr;${COMMON}${PAINT}${WETGL}${shadow?.glsl ?? ''} float hh(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.547);}`,
    fColor: `{vec2 w=vWP.xz,d=w-uSqC,q=vec2(dot(d,uSq.xy),dot(d,uSq.zw));float r=length(q),dist=length(vWP-cameraPosition),aa=max(fwidth(q.x),fwidth(q.y)),g0=N(w/1.1,0),g1=N(w/5.3,1),g2=N(w/37.,1);
      // камінь 20 × 14 см рядами, кожен зі своїм тоном
      float ro=floor(q.y/.14);vec2 b=vec2(q.x+mod(ro,2.)*.1,q.y),id=vec2(floor(b.x/.2),ro),f=vec2(mod(b.x,.2),mod(b.y,.14));float t=hh(id),fade=smoothstep(.07,.015,aa),j=max(ln(min(f.x,.2-f.x),.018,aa),ln(min(f.y,.14-f.y),.018,aa));
      vec3 dark=mix(vec3(.185,.17,.152),vec3(.285,.262,.234),mix(.5,t,fade)),lite=mix(vec3(.4,.38,.34),vec3(.5,.48,.43),mix(.5,t,fade));
      float an=atan(q.y,q.x)*24./6.2831853,ray=ln((fract(an)-.5)*r*6.2831853/24.,1.1,aa),ring=ln(mod(r-46.,16.)-8.,1.1,aa),edge=ln(r-${(p.lawn + 1.3).toFixed(2)},2.2,aa),far=step(${p.lawn.toFixed(1)},r);
      float k=max(max(ray*step(q.y,142.),ring*step(r,138.)),edge)*far;vec3 c=mix(dark,lite,k*(.8+.2*g1));c*=(.78+.3*g1+.16*g2)*(.86+.24*g0);c=mix(c,vec3(.085,.078,.068),j*.62*mix(.3,1.,fade));
      c*=1.-.3*smoothstep(.55,.72,N(w/9.,2))*smoothstep(.5,.62,g2);c=mix(c,vec3(.05,.048,.045),smoothstep(.7,.82,g1*.6+N(w/2.7,1)*.4)*.5);
      float cross_=min(abs(q.x),abs(q.y)),lawn=smoothstep(12.6,12.8,r)*smoothstep(${(p.lawn - 0.35).toFixed(2)},${(p.lawn - 0.45).toFixed(2)},r)*smoothstep(1.7,1.85,cross_);gGr=lawn;
      if(r<${p.lawn.toFixed(1)}){float path=ln(cross_-1.9,.24,aa)*step(12.4,r);c=mix(c*1.12,vec3(.42,.41,.38),max(path,max(ln(r-12.6,.3,aa)*step(1.7,cross_),ln(r-${(p.lawn - 0.2).toFixed(2)},.42,aa))));float dry;c=mix(c,grassCol(w,dry)*1.15,lawn);}
      pud=smoothstep(.6,.74,N(w/47.,1)*.72+N(w/11.,1)*.28)*uWet*uWet*(1.-gGr);c*=mix(1.,.55,uWet*(.8+.2*pud));diffuseColor.rgb=c;}`,
    fSnow: 'sk=mix(clamp(.66+(s1-.5)*1.5+(s0-.5)*.6,0.,1.),1.,gGr);sc=mix(sc,vec3(.45,.45,.445),.3*(1.-gGr));',
    fRough: 'roughnessFactor=mix(mix(.86,1.,gGr),mix(mix(.5,.13,pud),.8,gGr),uWet);',
    fNormal: `{float dc=length(vWP-cameraPosition),k=smoothstep(28.,3.,dc)*(1.-.9*pud);vec2 d=vWP.xz-uSqC,q=vec2(dot(d,uSq.xy),dot(d,uSq.zw));float ro=floor(q.y/.14);vec2 f=vec2(fract((q.x+mod(ro,2.)*.1)/.2),fract(q.y/.14))*2.-1.;vec2 e=f*f*f*.34*k*(1.-gGr);normal=bump(normal,e.x*uSq.xy+e.y*uSq.zw);}`,
    ...(shadow ? { fSun: 'bigShade(vWP)' } : {})
  }, { uSq: { value: new THREE.Vector4(p.ux, p.uz, p.vx, p.vz) }, uSqC: { value: new THREE.Vector2(p.x, p.z) }, ...(shadow?.uniforms ?? {}) });
}

/** Меблі площі: у спільні збирачі ctx; дерева – у список саду */
export function furnishSquare(ctx, garden, taken) {
  const { roads, props, lamps, colliders, terrain } = ctx;
  for (const p of roads.plazas) {
    const y = p.y + roads.paveY, at = (u, v, a, fn) => { const w = p.world(u, v), b = props.at(w.x, w.z); b.push(w.x, y, w.z, Math.atan2(p.vx, p.vz) + a); fn(b, w); b.pop(); return w; }, L = p.lamps, free = w => { const r = roads.nearestRing(w.x, w.z, 14); return !r || r.dist > 9.4; };
    // дуга ліхтарів: чорна опора, світла куля
    const lamp = (u, v, h, r = 2.2) => { const w = p.world(u, v); if (!free(w)) return; at(u, v, 0, b => { b.lathe(0, -0.2, 0, [[0.34, 0], [0.34, 0.5], [0.16, 0.75], [0.1, 1.2], [0.075, h - 0.3], [0.14, h - 0.15]], 9, '#1d1f21', { rough: 0.4, metal: 0.4 }); b.lathe(0, h - 0.18, 0, [[0.05, 0], [0.33, 0.14], [0.45, 0.42], [0.36, 0.72], [0.12, 0.92], [0, 0.95]], 12, '#fff1d6', { emit: -6, rough: 0.4 }); }); lamps.push({ x: w.x, y: y + h, z: w.z, r, col: [1, 0.82, 0.58], pow: 1.5 }); colliders.add(w.x, w.z, 0.2, 0.2, 0, 'barrier'); };
    for (let i = 0; i < L.n; i++) { const a = (i / (L.n - 1) - 0.5) * L.arc * Math.PI / 180; lamp(Math.sin(a) * L.r, Math.cos(a) * L.r, L.h); }
    for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * 6.2832; lamp(Math.cos(a) * 27, Math.sin(a) * 27, 4.2, 1); }
    for (let i = 0; i < 9; i++) { const a = Math.PI + (i + 0.5) / 9 * Math.PI; lamp(Math.cos(a) * 128, Math.sin(a) * 128, L.h); }
    // фонтан: гранітна чаша, вода, середня ваза
    at(0, 0, 0, b => { b.lathe(0, -0.2, 0, [[6, 0], [6, 0.72], [5.9, 0.8], [5.35, 0.8], [5.3, 0.3]], 48, '#8d8a86', stone).lathe(0, 0.42, 0, [[5.32, 0], [0, 0.001]], 48, '#1c3a44', { rough: 0.04, metal: 0.2 }).lathe(0, 0.1, 0, [[0.9, 0], [0.55, 0.5], [0.4, 1.1], [1.9, 1.55], [2, 1.7], [1.85, 1.7], [0.2, 1.5]], 28, '#9a9792', stone).lathe(0, 1.62, 0, [[1.8, 0], [0, 0.001]], 28, '#1c3a44', { rough: 0.04, metal: 0.2 }); }); { const w = p.world(0, 0); colliders.add(w.x, w.z, 5.4, 5.4, 0, 'building'); }
    // лави й клумби вздовж доріжок скверу
    const bench = (u, v, a) => { const w = at(u, v, a, b => { for (const e of [-0.75, 0.75]) b.box(e, 0, 0, 0.09, 0.42, 0.5, '#2a2c2e', zinc).box(e, 0.42, -0.22, 0.07, 0.5, 0.07, '#2a2c2e', zinc); for (let k = 0; k < 4; k++) b.box(0, 0.42, -0.17 + k * 0.13, 1.9, 0.045, 0.1, '#8a5f36', { ...wood, skip: '' }); for (let k = 0; k < 3; k++) b.box(0, 0.56 + k * 0.14, -0.27, 1.9, 0.1, 0.04, '#8a5f36', { ...wood, skip: '' }); }); colliders.add(w.x, w.z, 0.95, 0.3, Math.atan2(p.vx, p.vz) + a, 'barrier'); };
    for (const [du, dv, a] of [[1, 0, 0], [-1, 0, 0], [0, 1, Math.PI / 2], [0, -1, Math.PI / 2]]) for (const d of [17, 25, 33]) for (const e of [-1, 1]) bench(du * d + (dv ? e * 2.5 : 0), dv * d + (du ? e * 2.5 : 0), dv ? -e * Math.PI / 2 : e > 0 ? Math.PI : 0);
    for (let i = 0; i < 4; i++) { const a = (i + 0.5) / 4 * 6.2832; at(Math.cos(a) * 15.2, Math.sin(a) * 15.2, -a, b => { b.lathe(0, -0.05, 0, [[2, 0], [2, 0.24], [1.86, 0.24]], 24, '#b9b5ac', stone).lathe(0, 0.12, 0, [[1.86, 0], [1, 0.16], [0, 0.22]], 24, '#3d5a22', { rough: 1 }); for (let q = 0; q < 90; q++) { const r = 1.75 * Math.sqrt(hash2(q, i, 3)), t = hash2(q, i, 4) * 6.283, c = r > 1.15 ? '#e2b21c' : r > 0.6 ? '#c62f2a' : '#f1ede2'; b.box(r * Math.cos(t), 0.2, r * Math.sin(t), 0.11, 0.17, 0.11, c, { rough: 0.9, skip: 'b' }); } }); }
    // дерева скверу й саду за площею; з боку Держпрому простір відкритий
    const tree = (u, v, sp, s) => { const w = p.world(u, v), r = roads.nearestRing(w.x, w.z, 40); if (!(r && r.dist < 12)) garden.push([w.x, w.z, sp, s]); };
    for (let i = 0; i < 22; i++) { const a = (i + 0.35 * hash2(i, 1, 5)) / 22 * 6.2832, r = i % 2 ? 35 : 22 + 5 * hash2(i, 2, 5), u = Math.cos(a) * r, v = Math.sin(a) * r; if (Math.min(Math.abs(u), Math.abs(v)) > 3.4) tree(u, v, 1, 0.42 + 0.2 * hash2(i, 3, 5)); }
    for (let i = 0; i < 260; i++) { const u = (hash2(i, 7, 6) - 0.5) * 400, v = -146 - 150 * hash2(i, 8, 6); if (Math.abs(u) < 4.5) continue; const w = p.world(u, v); if (taken.some(t => (t.x - w.x) ** 2 + (t.z - w.z) ** 2 < (t.r + 4) ** 2)) continue; const k = hash2(i, 9, 6); tree(u, v, k < 0.62 ? 1 : k < 0.8 ? 3 : k < 0.92 ? 2 : 4, 0.5 + 0.42 * hash2(i, 10, 6)); }
    // червоні вогні на щоглі (p.beacons: [праворуч, у глиб, висота])
    for (const [u, v, h] of p.beacons ?? []) at(u, v, 0, b => b.box(0, h, 0, 0.55, 0.6, 0.55, '#ff2414', { emit: -14, rough: 0.4, skip: '' }));
    const f = p.world(0, p.flag.y); at(0, p.flag.y, 0, b => b.lathe(0, -0.2, 0, [[1.2, 0], [1.2, 1], [1.05, 1.05], [0.3, 1.05]], 20, '#6d6a68', stone).lathe(0, 0.8, 0, [[0.2, 0], [0.1, p.flag.h - 0.8], [0.18, p.flag.h - 0.7], [0, p.flag.h - 0.45]], 12, '#c9ced1', { rough: 0.25, metal: 0.8 })); colliders.add(f.x, f.z, 1.2, 1.2, 0, 'building'); p.flagAt = { x: f.x, y: y + p.flag.h - 4.3, z: f.z, h: Math.atan2(p.vx, p.vz) };
  }
}

/** Прапор 6 × 4 м на вітрі */
export function flagMesh(p) {
  const g = new THREE.PlaneGeometry(6, 4, 30, 12); g.translate(3.15, 2, 0);
  const m = new THREE.Mesh(g, worldMat({ roughness: 0.75, side: THREE.DoubleSide }, {
    vPars: 'varying float vFy;', vNormal: 'float fA=smoothstep(0.,3.,position.x),fP=position.x*1.7-uTime*4.6+position.y*.35;objectNormal=normalize(vec3(-.62*fA*cos(fP)*.6,-.1*cos(fP)*fA,1.));',
    vBegin: 'vFy=position.y;transformed.z+=.36*fA*sin(fP)+.1*fA*sin(fP*2.3+1.);transformed.y-=.05*position.x*fA+.12*fA*(.5+.5*sin(uTime*.7));transformed.x-=.14*fA*(.5+.5*sin(uTime*1.1));',
    fPars: 'varying float vFy;', fColor: 'diffuseColor.rgb=mix(vec3(1.,.66,0.),vec3(0.,.095,.47),smoothstep(1.97,2.03,vFy));', fEmit: 'totalEmissiveRadiance+=diffuseColor.rgb*uNight*.12;'
  })); m.position.set(p.flagAt.x, p.flagAt.y, p.flagAt.z); m.rotation.y = p.flagAt.h + Math.PI; m.castShadow = true; m.name = 'flag'; return m;
}
