// Двір і парк університету (сайт kind: 'university'): тераса з асфальтом і газоном, сходи парку з уступчастими стінками, огорожа, ліхтарі, молот-експонат.
// Місцеві координати сайта: u – праворуч за в'їздом, b – углиб від осі дороги; кадр споруди: x = u − CAMPUS.axis, y = b − CAMPUS.front.
import * as THREE from 'three';
import { COMMON, PAINT, WETGL } from './ground.js';
import { CAMPUS as C, SPUR, YARD } from './roads.js';
import { T } from './surfaces.js';
import { hash2 } from './noise.js';
import { worldMat } from './shared.js';
import { LEAF } from './sites.js';

const stone = { tex: T.concrete, rough: 0.75, scale: 2.4 }, conc = { tex: T.concrete, rough: 0.95, scale: 3 }, brick = { tex: T.brick, rough: 0.95, scale: 2.4 }, iron = { rough: 0.45, metal: 0.4 }, paint = { rough: 0.45, metal: 0.25 }, wood = { tex: T.wood, rough: 0.8, scale: 1.2 };
const BLACK = '#1f2224', GREY = '#b9b6ae', BRICK = '#b57a62';

/** Поверхня тераси: рівно біля двору, схил, рівно навколо споруди; за краєм – укіс, як у дворах. Висоти – ті самі, що в roads.ribbonHeight */
export function buildCampusGeometry(f, roads) {
  const pos = [], nor = [], idx = [], K = roads.plazaSkirt, k = roads.plazaFall, B = [C.b0, C.low, C.top, C.b1], Y = [0, 0, C.lift, C.lift], sl = C.lift / (C.top - C.low);
  const v = (u, b, y, nu, nb) => { const w = f.world(u, b), l = Math.hypot(nu, 1, nb); pos.push(w.x, f.y + y, w.z); nor.push((f.U[0] * nu + f.V[0] * nb) / l, 1 / l, (f.U[1] * nu + f.V[1] * nb) / l); return pos.length / 3 - 1; };
  const tri = (a, b, c) => { const ux = pos[3 * b] - pos[3 * a], uz = pos[3 * b + 2] - pos[3 * a + 2], vx = pos[3 * c] - pos[3 * a], vz = pos[3 * c + 2] - pos[3 * a + 2]; uz * vx - ux * vz > 0 ? idx.push(a, b, c) : idx.push(a, c, b); };
  const quad = (p, nu, nb) => { const q = p.map(([u, b, y]) => v(u, b, y, nu, nb)); tri(q[0], q[1], q[2]); tri(q[0], q[2], q[3]); };
  for (let i = 0; i < 3; i++) { const [a, b, ya, yb] = [B[i], B[i + 1], Y[i], Y[i + 1]], n = i === 1 ? -sl : 0; quad([[C.u0, a, ya], [C.u1, a, ya], [C.u1, b, yb], [C.u0, b, yb]], 0, n); for (const [u, s] of [[C.u0, -1], [C.u1, 1]]) quad([[u, a, ya], [u, b, yb], [u + s * K, b, yb - K * k], [u + s * K, a, ya - K * k]], s * k, n); }
  for (const [b, y, s] of [[C.b0, 0, -1], [C.b1, C.lift, 1]]) { quad([[C.u0, b, y], [C.u1, b, y], [C.u1 + K, b + s * K, y - K * k], [C.u0 - K, b + s * K, y - K * k]], 0, s * k); for (const [u, e] of [[C.u0, -1], [C.u1, 1]]) quad([[u, b, y], [u + e * K, b, y - K * k], [u + e * K, b + s * K, y - K * k], [u, b, y]], e * k, 0); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); g.computeBoundingSphere(); return g;
}

/** Асфальт тераси з бордюром, плити доріжки, газон на схилі */
export function campusMaterial(f) {
  const o = f.world(C.axis, C.front), top = (C.top - C.front).toFixed(2), back = (C.b1 - 4 - C.front).toFixed(2);
  return worldMat({ roughness: 0.92 }, {
    fPars: `uniform vec4 uSq; uniform vec2 uSqC; float gGr,gAs;${COMMON}${PAINT}${WETGL}`,
    fColor: `{vec2 w=vWP.xz,d=w-uSqC,q=vec2(dot(d,uSq.xy),dot(d,uSq.zw));float aa=max(fwidth(q.x),fwidth(q.y)),ax=abs(q.x),g0=N(w/.9,0),g1=N(w/6.1,1),g2=N(w/29.,1),dist=length(vWP-cameraPosition),fade=smoothstep(.09,.02,aa);
      float ter=step(${top},q.y)*step(q.y,${back})*step(ax,${C.side.toFixed(1)}),path=step(q.y,${top})*step(ax,${(C.path + 0.3).toFixed(2)}),axis=ter*step(ax,5.9)*step(q.y,0.);gGr=1.-max(ter,path);gAs=ter*(1.-axis);
      vec3 as=vec3(.148,.148,.153)*(.72+.34*g1+.3*g0)*(.86+.28*g2);as=mix(as,vec3(.06,.06,.062),smoothstep(.62,.7,N(w/13.,2))*.35);
      vec2 pf=vec2(mod(q.x+.25*step(.5,fract(q.y/1.)),.5),mod(q.y,.5));float j=max(ln(min(pf.x,.5-pf.x),.02,aa),ln(min(pf.y,.5-pf.y),.02,aa));vec3 pl=vec3(.36,.352,.33)*(.76+.3*g1+.16*g0)*(.93+.14*fract(sin(dot(floor(q/.5),vec2(12.9,78.2)))*43758.5)*fade);pl*=1.-.45*j*mix(.3,1.,fade);
      float dry;vec3 c=mix(grassCol(w,dry)*1.1,mix(as,pl,max(axis,path)),1.-gGr);
      float kerb=max(ln(q.y-(${top}),.2,aa)*step(ax,${C.side.toFixed(1)}),max(ln(ax-${C.side.toFixed(1)},.2,aa)*step(${top},q.y)*step(q.y,${back}),ln(q.y-${back},.2,aa)*step(ax,${C.side.toFixed(1)})));c=mix(c,vec3(.4,.39,.365)*(.8+.3*g1),kerb);
      pud=smoothstep(.62,.72,g2*.6+g1*.4)*uWet*(1.-gGr);c*=mix(1.,mix(.52,.72,gGr),uWet*(.8+.2*pud));diffuseColor.rgb=c;}`,
    fSnow: 'sk=mix(clamp(mix(.62,.36,gAs)+(s1-.5)*1.5+(s0-.5)*.6,0.,1.),1.,gGr);sc=mix(sc,vec3(.42,.415,.4),.4*(1.-gGr));',
    fRough: 'roughnessFactor=mix(mix(.92,1.,gGr),mix(mix(.42,.07,pud),.85,gGr),uWet);',
    fNormal: '{float k=smoothstep(40.,3.,length(vWP-cameraPosition))*(1.-pud);vec2 p=vWP.xz/.7,e=vec2(.004,0.);float h=N(p,0);normal=bump(normal,vec2(N(p+e.xy,0)-h,N(p+e.yx,0)-h)/e.x*.016*k);}'
  }, { uSq: { value: new THREE.Vector4(f.U[0], f.U[1], f.V[0], f.V[1]) }, uSqC: { value: new THREE.Vector2(o.x, o.z) } });
}

export function furnishCampus(ctx, garden) {
  const { roads, props, lamps, colliders, signs, atlas } = ctx;
  for (const f of roads.sites) {
    if (!f.campus) continue; const o = f.world(0, SPUR), b = props.at(o.x, o.z), H = f.heading, D = YARD.v1 - SPUR, { u0, u1 } = YARD, up = C.lift;
    const solid = (u, q, hw, hl, turn = 0, kind = 'barrier') => { const w = f.world(u, q); colliders.add(w.x, w.z, hw, hl, H + turn, kind); }, light = (u, q, y, r, pow, h) => { const w = f.world(u, q); lamps.push({ x: w.x, y: f.y + y, z: w.z, r, col: [1, 0.84, 0.62], pow, h }); };
    b.push(o.x, f.y, o.z, H); const Z = q => SPUR - q;                              // углиб двору – від'ємна z
    // ── огорожа: цегляні стовпи з кам'яними шапками, цоколь і ковані прути ──
    const post = (u, q, h, w = 0.55) => b.box(u, -0.5, Z(q), w, h + 0.5, w, BRICK, brick).box(u, h, Z(q), w + 0.16, 0.12, w + 0.16, GREY, { ...stone, skip: '' }).box(u, h + 0.12, Z(q), w * 0.6, 0.14, w * 0.6, GREY, stone);
    const rail = (a, c, e, g) => { const L = Math.hypot(e - a, g - c), n = Math.max(1, Math.round(L / 4.6)), t = Math.atan2(g - c, e - a); for (let i = 0; i <= n; i++) post(a + (e - a) * i / n, c + (g - c) * i / n, 2.05); for (let i = 0; i < n; i++) { const m = (i + 0.5) / n, w = L / n - 0.55; b.push(a + (e - a) * m, 0, Z(c + (g - c) * m), t).box(0, -0.5, 0, w, 0.95, 0.34, GREY, stone); for (const y of [0.62, 1.72]) b.box(0, y, 0, w, 0.05, 0.05, BLACK, { ...iron, skip: 'ew' }); const p = Math.round(w / 0.19); for (let j = 0; j < p; j++) b.box((j + 0.5) / p * w - w / 2, 0.45, 0, 0.022, 1.45, 0.022, BLACK, { ...iron, skip: 'tb' }); b.pop(); } solid((a + e) / 2, (c + g) / 2, L / 2, 0.2, t); };
    rail(u0, SPUR + 0.5, -9.4, SPUR + 0.5); rail(9.4, SPUR + 0.5, u1, SPUR + 0.5); rail(u0, SPUR + 5, u0, YARD.v1 - 0.4); rail(u1, SPUR + 5, u1, YARD.v1 - 0.4);
    for (const e of [-1, 1]) { b.box(e * 8.6, -0.5, -0.5, 0.95, 4.1, 0.95, BRICK, brick).box(e * 8.6, 0, -0.5, 1.08, 0.7, 1.08, GREY, stone).box(e * 8.6, 3.6, -0.5, 1.25, 0.16, 1.25, GREY, { ...stone, skip: '' }).lathe(e * 8.6, 3.76, -0.5, [[0.16, 0], [0.3, 0.12], [0.36, 0.34], [0.26, 0.6], [0, 0.7]], 14, '#fff1d6', { emit: -5, rough: 0.4 }); solid(e * 8.6, SPUR + 0.5, 0.5, 0.5); light(e * 8.6, SPUR + 0.5, 4.1, 1, 0.7, 4);
      b.push(e * 8.1, 0, -1, e * -LEAF); solid(e * (8.1 + 3.7), SPUR + 1 + 3.7 * Math.sin(Math.PI - LEAF), 3.7, 0.2, e * (Math.PI - LEAF)); for (const y of [0.25, 1.1, 2.2]) b.box(-e * 3.7, y, 0, 7.2, 0.06, 0.05, BLACK, iron); for (let i = 0; i < 28; i++) b.box(-e * (0.2 + i * 0.26), 0.25, 0, 0.026, 2.2 + 0.25 * Math.sin(i / 27 * Math.PI), 0.026, BLACK, { ...iron, skip: 'tb' }); b.pop(); }
    b.box(13.2, 0, -4.5, 4.2, 2.9, 3.6, BRICK, brick).box(13.2, 2.9, -4.5, 4.8, 0.25, 4.2, '#8d9498', { tex: T.seam, scale: 2, skip: '' }).box(11.08, 1, -4.5, 0.05, 1.3, 2.4, '#26323a', { rough: 0.08, skip: '' }).box(13.2, 1, -2.68, 2.4, 1.3, 0.05, '#26323a', { rough: 0.08, skip: '' }); solid(13.2, SPUR + 4.5, 2.1, 1.8, 0, 'building');
    { const w = f.world(-16.2, SPUR + 0.02); signs.add(atlas.face.label(f.name.uk, '#6e2a1e', '#fff6e6'), w.x, f.y + 3.05, w.z, H, 11); for (const e of [-1, 1]) b.box(-16.2 + e * 4.9, 0, -0.12, 0.12, 3.4, 0.12, BLACK, iron); }
    // ── двір: ліхтарі, низький парапет до парку, стовпчики перед сходами ──
    for (const [u, v] of [[-52, 10], [8, 10], [-52, 50], [16, 50]]) { b.lathe(u, -0.2, -v, [[0.3, 0], [0.3, 0.7], [0.13, 0.95], [0.08, 8.6]], 10, BLACK, iron); for (const e of [-1, 1]) b.beam([u, 8.2, -v], [u + e * 1.1, 8.55, -v], 0.07, 0.07, BLACK, iron).box(u + e * 1.25, 8.42, -v, 0.7, 0.14, 0.34, BLACK, iron).box(u + e * 1.25, 8.38, -v, 0.6, 0.05, 0.28, '#ffe2b8', { emit: -11, skip: 't' }); solid(u, SPUR + v, 0.3, 0.3); light(u, SPUR + v, 8.3, 2.6, 2.3, 8.3); }
    const q1 = YARD.v1 - 0.4; for (const [a, e] of [[u0, C.axis - 5.6], [C.axis + 5.6, u1]]) { const w = e - a; b.box((a + e) / 2, -0.4, Z(q1), w, 0.95, 0.4, GREY, stone).box((a + e) / 2, 0.55, Z(q1), w + 0.1, 0.1, 0.54, '#c9c5ba', { ...stone, skip: '' }); solid((a + e) / 2, q1, w / 2, 0.27); }
    for (let i = -3; i <= 3; i++) { b.lathe(C.axis + i * 1.5, -0.1, Z(q1), [[0.13, 0], [0.13, 0.85], [0.16, 0.9], [0.1, 1.02], [0, 1.04]], 10, BLACK, iron); solid(C.axis + i * 1.5, q1, 0.16, 0.16); }
    // пневматичний молот – експонат на постаменті
    { const u = 16, v = 28, G = '#3f5f52', S = '#b9bec1'; b.box(u, -0.3, -v, 4.6, 0.75, 3.2, GREY, stone).box(u, 0.45, -v, 4.2, 0.12, 2.8, '#c9c5ba', stone); b.push(u, 0.57, -v, Math.PI / 2); b.box(0, 0, 0.55, 1.15, 0.5, 2.1, G, paint).box(0, 0.5, 1.05, 0.95, 1.7, 1, G, paint).box(0, 2.2, 0.55, 0.95, 0.85, 2, G, paint).lathe(0, 2.05, -0.3, [[0.36, 0], [0.36, 1.35], [0.42, 1.38], [0.42, 1.5], [0.2, 1.62], [0, 1.62]], 16, G, paint).lathe(0, 2.1, 1.1, [[0.3, 0.8], [0.3, 1.5], [0.34, 1.52], [0, 1.6]], 14, G, paint).box(0, 1.5, -0.3, 0.42, 0.6, 0.42, S, { rough: 0.25, metal: 0.8 }).box(0, 1.3, -0.3, 0.3, 0.2, 0.46, S, { rough: 0.3, metal: 0.8 }).box(0, 0, -0.55, 0.9, 0.75, 0.8, '#4a4d4f', iron).box(0, 0.75, -0.4, 0.34, 0.2, 0.5, S, { rough: 0.3, metal: 0.8 }); b.rod([-0.62, 2.55, 1.05], [-0.48, 2.55, 1.05], 0.62, 20, '#2c2f31', { ...iron, caps: 1 }); b.pop(); solid(u, SPUR + v, 2.3, 1.6, 0, 'building'); b.box(u - 2.42, 0.1, -v, 0.03, 0.34, 0.9, '#b08d3a', { rough: 0.3, metal: 0.8, skip: '' }); }
    // ── сходи парку: 22 сходинки, уступчасті стінки з каменю ──
    const n = 22, run = (C.top - C.low) / n, x = C.axis; for (let k = 0; k < n; k++) { const y = up * (k + 1) / n; b.box(x, y - 0.5, Z(C.low + (k + 0.5) * run), 2 * C.path, 0.5, run + 0.02, k % 2 ? '#c4c0b4' : '#bcb8ac', { ...stone, skip: 'bn' }); }
    for (const e of [-1, 1]) { const m = 7, l = (C.top - C.low + 0.6) / m; for (let j = 0; j < m; j++) { const a = C.low - 0.3 + j * l, y = up * Math.min(1, Math.max(0, a + l - C.low) / (C.top - C.low)) + 0.28; b.box(x + e * (C.path + 0.32), y - 1.6, Z(a + l / 2), 0.6, 1.6, l, '#b5a08c', { ...conc, scale: 1.8 }).box(x + e * (C.path + 0.32), y, Z(a + l / 2), 0.78, 0.13, l + 0.1, '#cfcabd', { ...stone, skip: '' }); } solid(x + e * (C.path + 0.32), (C.low + C.top) / 2, 0.36, (C.top - C.low) / 2 + 0.3); }
    // ── тераса: ліхтарі з трьома кулями, лави, клумби біля входу ──
    const globe = (px, py) => { const u = x + px, q = C.front + py, y = up * Math.min(1, Math.max(0, (q - C.low) / (C.top - C.low))); b.push(u, y, Z(q), 0).lathe(0, -0.2, 0, [[0.2, 0], [0.2, 0.45], [0.1, 0.7], [0.055, 3.5], [0.055, 3.9]], 9, BLACK, iron); for (let i = 0; i < 3; i++) { const a = i / 3 * 6.2832 + 0.5, X = 0.42 * Math.cos(a), Q = 0.42 * Math.sin(a); b.beam([0, 3.55, 0], [X, 3.72, Q], 0.04, 0.04, BLACK, iron).lathe(X, 3.72, Q, [[0.05, 0], [0.17, 0.08], [0.21, 0.23], [0.15, 0.39], [0, 0.45]], 10, '#fff1d6', { emit: -6, rough: 0.4 }); } b.pop(); solid(u, q, 0.2, 0.2); light(u, q, y + 3.9, 1.2, 1.1, 4); };
    for (const e of [-1, 1]) { globe(e * 13, -8); globe(e * 32, -8); globe(e * 50, -9); globe(e * 6.4, -32.3); }
    for (const e of [-1, 1]) { const px = x + e * 1.27, z = Z(C.front) + 0.22; b.box(px, up + 3.75, z, 0.2, 0.34, 0.2, '#ffe2b8', { emit: -10, skip: '' }).box(px, up + 4.09, z, 0.28, 0.06, 0.28, BLACK, { ...iron, skip: '' }); light(px, C.front - 0.4, up + 3.9, 0.7, 0.7, 3.5); }      // світло над входом
    const bench = (px, py, a) => { b.push(x + px, up, Z(C.front + py), a); for (const e of [-0.75, 0.75]) b.box(e, 0, 0, 0.09, 0.42, 0.5, BLACK, iron).box(e, 0.42, -0.22, 0.07, 0.5, 0.07, BLACK, iron); for (let k = 0; k < 4; k++) b.box(0, 0.42, -0.17 + k * 0.13, 1.9, 0.045, 0.1, '#8a5f36', { ...wood, skip: '' }); for (let k = 0; k < 3; k++) b.box(0, 0.56 + k * 0.14, -0.27, 1.9, 0.1, 0.04, '#8a5f36', { ...wood, skip: '' }); b.pop(); solid(x + px, C.front + py, 0.95, 0.3); };
    for (const e of [-1, 1]) for (const d of [9.5, 18, 26, 40]) bench(e * d, -13.9, Math.PI);
    for (const e of [-1, 1]) { const px = x + e * 11, w = 7.4; b.box(px, up - 0.2, Z(C.front - 3.1), w, 0.5, 2, '#c9c5ba', stone).box(px, up + 0.28, Z(C.front - 3.1), w - 0.3, 0.08, 1.7, '#3a2c1f', { rough: 1, skip: 'b' }); solid(px, C.front - 3.1, w / 2, 1); for (let q = 0; q < 130; q++) { const s = hash2(q, e + 5, 3) - 0.5, t = hash2(q, e + 5, 4) - 0.5; b.box(px + s * (w - 0.6), up + 0.34, Z(C.front - 3.1 + t * 1.45), 0.15, 0.17 + 0.12 * hash2(q, e, 5), 0.15, Math.abs(t) > 0.32 ? '#e2b21c' : q % 3 ? '#b8322c' : '#efe9dd', { rough: 0.9, skip: 'b' }); } }
    b.pop();
    // ── дерева: парк між дорогою й двором, схил, боки; вісь фасаду відкрита, щоб корпус було видно з дороги ──
    const tree = (px, py, sp, s) => { const w = f.world(x + px, C.front + py); garden.push([w.x, w.z, sp, s]); };
    for (const [px, py, sp, s] of [[-27, -21, 1, 0.42], [15.5, -20.5, 1, 0.44], [37.5, -19.5, 3, 0.42], [-45, -22.5, 3, 0.46], [-14, -28.5, 1, 0.38], [26, -28, 1, 0.46], [49, -26, 1, 0.5], [-35, -29.5, 2, 0.5], [-57, -19, 1, 0.52], [59.5, -17, 3, 0.5]]) tree(px, py, sp, s * 1.4);
    for (const e of [-1, 1]) for (let i = 0; i < 6; i++) tree(e * (59.5 + 1.5 * hash2(i, e, 7)), -6 + i * 11.5, i % 3 ? 1 : 3, 0.46 + 0.2 * hash2(i, e, 8));
    for (let i = 0; i < 46; i++) { const l = i % 2, u = l ? 17 + 42 * hash2(i, 1, 61) : -86 + 44 * hash2(i, 1, 61), q = 25 + 58 * hash2(i, 2, 61), k = hash2(i, 3, 61), w = f.world(u, q); garden.push([w.x, w.z, k < 0.6 ? 1 : k < 0.8 ? 3 : 2, 0.46 + 0.3 * hash2(i, 4, 61)]); }
  }
}
