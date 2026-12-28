// Фасади впізнаваних споруд: збирач стін із прорізами та один матеріал на все (штукатурка, цегла, камінь, дах, вікна).
// Вікно – прямокутник скла; рами, стулки, глибину кімнати, штори й світло малює шейдер, тому вікно коштує 2 трикутники й не мерехтить удалині.
import * as THREE from 'three';
import { lin } from './build.js';
import { worldMat } from './shared.js';

/** Розміри намальованих вікон у байтах ознаки: 1/64 м, найбільше 3,98 м */
export const WIN = 64;
export const K = { plaster: 0, window: 1, roof: 2, paint: 3, wall: 4, brick: 5, stone: 6, seam: 7, brickwall: 8, arch: 9, brickpaint: 10 };   // wall, brickwall – стіна з намальованими вікнами: k = [вид, ширина, крок, висота вікна × WIN], g = [перше вікно, скільки, поверх, підвіконня]; arch – вікно з лучковим або півкруглим верхом: k = [вид, стріла × 200, імпост × 200, друга горизонталь × 200] (частки висоти); brickpaint – фарбована цегла

export class Facade {
  constructor() { this.p = []; this.n = []; this.c = []; this.f = []; this.k = []; this.g = []; this.i = []; }
  get triangles() { return this.i.length / 3; }
  vert(p, n, col, sd, f, k, g) { for (let i = 0; i < 4; i++) if (!(k[i] === undefined || (k[i] >= 0 && k[i] <= 255))) throw new RangeError('Ознака фасаду не влазить у байт: ' + k);      // інакше вікна мовчки зникають
    const l = typeof col === 'string' ? lin(col) : col; this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(l[0], l[1], l[2], sd); this.f.push(f[0], f[1], f[2], f[3]); this.k.push(k[0], k[1] ?? 0, k[2] ?? 0, k[3] ?? 0); this.g.push(g[0], g[1], g[2], g[3]); return this.p.length / 3 - 1; }
  /** Чотирикутник проти годинникової з боку нормалі; F – по чотири числа на вершину (uv у метрах + два параметри) */
  quad(P, F, col, k, o = {}) {
    const [a, b, , d] = P, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2]; let n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; const l = Math.hypot(...n) || 1; n = o.n ?? n.map(v => v / l);
    const g = o.g ?? [0, 0, 0, 0], i = P.map((p, q) => this.vert(p, n, o.cols?.[q] ?? col, o.seed ?? 0, F[q], k, g))[0]; this.i.push(i, i + 1, i + 2, i, i + 2, i + 3); return this;
  }
  /** Опуклий багатокутник проти годинникової з боку нормалі */
  poly(P, uv, col, k, o = {}) { const [a, b, c] = P, u = b.map((v, i) => v - a[i]), v = c.map((q, i) => q - a[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1, i = P.map((p, q) => this.vert(p, n.map(t => t / l), col, o.seed ?? 0, [...uv[q], o.below ?? 99, 0], k, [0, 0, 0, 0]))[0]; for (let q = 1; q + 1 < P.length; q++) this.i.push(i, i + q, i + q + 1); return this; }
  /** Горизонтальний багатокутник [[x, z], …] на висоті y; up – лицем угору */
  flat(poly, y, col, k, up = true, holes = []) {
    const V = q => q.map(([x, z]) => new THREE.Vector2(x, z)), all = [poly, ...holes].flat(), tris = THREE.ShapeUtils.triangulateShape(V(poly), holes.map(V)), base = all.map(([x, z]) => this.vert([x, y, z], [0, up ? 1 : -1, 0], col, 0, [x, z, 99, 0], k, [0, 0, 0, 0]))[0];
    for (const [a, b, c] of tris) { const A = all[a], B = all[b], C = all[c], s = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); this.i.push(base + a, ...((s < 0) === up ? [base + b, base + c] : [base + c, base + b])); } return this;
  }
  /** Паралелепіпед: низ y, центр x, z, поворот a навколо вертикалі */
  box(x, y, z, w, h, d, col, k, o = {}) {
    const c = Math.cos(o.a ?? 0), s = Math.sin(o.a ?? 0), T = (u, v, q) => [x + c * u + s * q, y + v, z - s * u + c * q], W = w / 2, D = d / 2, sk = o.skip ?? 'b', side = (a, b, L) => this.quad([T(a[0], 0, a[1]), T(b[0], 0, b[1]), T(b[0], h, b[1]), T(a[0], h, a[1])], [[0, y, 99, 0], [L, y, 99, 0], [L, y + h, 99, 0], [0, y + h, 99, 0]], col, k, o);
    if (!sk.includes('s')) side([-W, D], [W, D], w); if (!sk.includes('n')) side([W, -D], [-W, -D], w); if (!sk.includes('e')) side([W, D], [W, -D], d); if (!sk.includes('w')) side([-W, -D], [-W, D], d);
    const F = [[0, 0, 99, 0], [w, 0, 99, 0], [w, d, 99, 0], [0, d, 99, 0]]; if (!sk.includes('t')) this.quad([T(-W, h, D), T(W, h, D), T(W, h, -D), T(-W, h, -D)], F, o.top ?? col, o.topK ?? k, o); if (!sk.includes('b')) this.quad([T(-W, 0, -D), T(W, 0, -D), T(W, 0, D), T(-W, 0, D)], F, col, k, o); return this;
  }
  /** Тонкий стрижень між двома точками, переріз – квадрат 2r */
  bar(p, q, r, col, k = [K.paint]) {
    const d = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize(), up = Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), X = new THREE.Vector3().crossVectors(up, d).normalize(), Y = new THREE.Vector3().crossVectors(d, X), at = (b, a, e) => [b[0] + (X.x * a + Y.x * e) * r, b[1] + (X.y * a + Y.y * e) * r, b[2] + (X.z * a + Y.z * e) * r], C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let i = 0; i < 4; i++) { const [a, e] = C[i], [b, f] = C[(i + 1) % 4]; this.quad([at(p, b, f), at(p, a, e), at(q, a, e), at(q, b, f)], [[0, 0, 99, 0], [0, 0, 99, 0], [0, 1, 99, 0], [0, 1, 99, 0]], col, k); } return this;
  }
  geometry() {
    const g = new THREE.BufferGeometry(), n = this.p.length / 3, f = (a, s) => new THREE.Float32BufferAttribute(a, s); g.setAttribute('position', f(this.p, 3));
    const nn = new Int8Array(n * 4), cc = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { nn[i * 4 + k] = Math.round(this.n[i * 3 + k] * 127); cc[i * 4 + k] = Math.min(255, Math.round(Math.sqrt(this.c[i * 4 + k]) * 255)); } cc[i * 4 + 3] = this.c[i * 4 + 3]; }
    g.setAttribute('normal', new THREE.BufferAttribute(nn, 4, true)); g.setAttribute('aCol', new THREE.BufferAttribute(cc, 4, true)); g.setAttribute('aF', f(this.f, 4)); g.setAttribute('aK', new THREE.BufferAttribute(new Uint8Array(this.k), 4)); g.setAttribute('aG', f(this.g, 4));
    g.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); g.computeBoundingBox(); g.computeBoundingSphere(); return g;
  }
}

/**
 * Одна стіна: від точки a до точки b у плані (зовнішній бік – праворуч від напрямку, якщо дивитися згори на план x–z), вікна – прорізи з укосами.
 * holes: [{ s, z, w, h, k:[стулок, рядів, поділ ×200], fl, col, sill, deep, rise – стріла арки, blind – глуха ніша, door – без скла, flush – скло врівень (lo) }] – ряди спільної висоти групуються самі.
 */
export function wall(F, a, b, z0, z1, holes, o) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L, nx = -tz, nz = tx, e = 0.004, col = o.col, kind = o.kind ?? [K.plaster], seed = o.seed ?? 0, dy = o.dy ?? 0, at = (s, z, d = 0) => [a[0] + tx * s - nx * d, z + dy, a[1] + tz * s - nz * d], N = [nx, 0, nz];
  const part = (s0, s1, y0, y1, top) => { if (s1 - s0 > 1e-3 && y1 - y0 > 1e-3) F.quad([at(s0, y0), at(s1, y0), at(s1, y1), at(s0, y1)], [[s0, y0, top - y0, 0], [s1, y0, top - y0, 0], [s1, y1, top - y1, 0], [s0, y1, top - y1, 0]], col, kind, { n: N, seed }); };
  const rows = new Map(); for (const h of holes) { const k = h.z.toFixed(2) + ':' + h.h.toFixed(2); rows.has(k) ? rows.get(k).push(h) : rows.set(k, [h]); }
  // смуги за висотою: кожна межа прорізу ділить стіну, тож різні за висотою вікна уживаються на одній стіні
  // Краї стіни беремо точними: округлення могло викинути нижню межу, і глуха стіна зникала цілком
  const cuts = [z0, ...[...new Set(holes.flatMap(h => [h.z, h.z + h.h]).map(v => +v.toFixed(3)))].filter(v => v > z0 + 0.002 && v < z1 - 0.002).sort((p, q) => p - q), z1];
  for (let i = 0; i + 1 < cuts.length; i++) {
    const y0 = cuts[i], y1 = cuts[i + 1], ym = (y0 + y1) / 2, open = holes.filter(h => h.z < ym && h.z + h.h > ym).sort((p, q) => p.s - q.s), over = holes.filter(h => Math.abs(h.z - y1) < 0.01).sort((p, q) => p.s - q.s), cap = i + 2 === cuts.length, top = open.length ? 99 : cap ? y1 : y1 + 40; let s = 0;
    // патьоки лишаються лише під відливами: смугу під вікнами ділимо на частини «під вікном» і «поруч»
    if (!open.length && over.length) { const e1 = y1 + e, run = []; for (const h of over) { const r = run.at(-1); if (r && h.s - r[1] < 0.5) r[1] = h.s + h.w + 0.08; else run.push([Math.max(0, h.s - 0.08), h.s + h.w + 0.08]); } for (const r of run) { part(s, r[0], y0 - (i ? e : 0), e1, y1 + 40); part(r[0], Math.min(L, r[1]), y0 - (i ? e : 0), e1, y1); s = Math.min(L, r[1]); } part(s, L, y0 - (i ? e : 0), e1, y1 + 40); continue; }
    for (const h of open) { part(s, h.s, y0 - (i ? e : 0), y1 + e, top); s = h.s + h.w; } part(s, L, y0 - (open.length && i ? e : 0), y1 + (open.length ? e : 0), top);
  }
  for (const h of holes) {
    const D = h.deep ?? 0.3, s0 = h.s, s1 = h.s + h.w, y0 = h.z, y1 = h.z + h.h, f = [[0, 0, 99, 0], [0, 0, 99, 0], [0, 1, 99, 0], [0, 1, 99, 0]], rc = h.reveal ?? col, dk = (typeof rc === 'string' ? lin(rc) : rc).map(v => v * 0.72), rk = h.revealK ?? o.revealK ?? kind[0], ra = h.rise ?? 0, ys = y1 - ra, fz = rk === K.brick || rk === K.brickpaint ? [[D + 0.06, ys, 99, 0], [0.06, ys, 99, 0], [0.06, y0, 99, 0], [D + 0.06, y0, 99, 0]] : f, r = (P, n, q) => F.quad(P, n[1] ? f : fz, rc, [rk], { n, seed, cols: q });      // цегла на відкосах – у справжньому масштабі
    if (!h.flush && ra > 0.001) {
      // арка: дуга з відрізків, заповнення між нею й прямокутним прорізом
      const c = h.w / 2, Rr = (c * c + ra * ra) / (2 * ra), am = ra > c ? Math.PI - Math.asin(Math.min(1, c / Rr)) : Math.asin(Math.min(1, c / Rr)), m = o.arc ?? 8, A = Array.from({ length: m + 1 }, (_, i) => { const t = -am + 2 * am * i / m; return [s0 + c + Rr * Math.sin(t), y1 - Rr + Rr * Math.cos(t)]; });
      for (let i = 0; i < m; i++) { const [p, q] = [A[i], A[i + 1]], t = -am + 2 * am * (i + 0.5) / m, nn = [-Math.sin(t) * tx, -Math.cos(t), -Math.sin(t) * tz]; F.quad([at(p[0], p[1], -e), at(p[0], p[1], D), at(q[0], q[1], D), at(q[0], q[1], -e)], [[0.06, i * 0.075 + 0.02, 99, 0], [D + 0.06, i * 0.075 + 0.02, 99, 0], [D + 0.06, i * 0.075 + 0.055, 99, 0], [0.06, i * 0.075 + 0.055, 99, 0]], rc, [rk], { n: nn, seed, cols: [rc, dk, dk, rc] }); F.quad([at(p[0], p[1]), at(q[0], q[1]), at(q[0], y1 + e), at(p[0], y1 + e)], [[p[0], p[1], 99, 0], [q[0], q[1], 99, 0], [q[0], y1, 99, 0], [p[0], y1, 99, 0]], col, kind, { n: N, seed }); }
    }
    if (!h.flush) {
      r([at(s0, y0, D), at(s0, y0, -e), at(s0, ys, -e), at(s0, ys, D)].reverse(), [tx, 0, tz], [dk, rc, rc, dk].reverse()); r([at(s1, y0, -e), at(s1, y0, D), at(s1, ys, D), at(s1, ys, -e)].reverse(), [-tx, 0, -tz], [rc, dk, dk, rc].reverse());
      if (ra <= 0.001) r([at(s0, y1, -e), at(s0, y1, D), at(s1, y1, D), at(s1, y1, -e)], [0, -1, 0], [rc, dk, dk, rc]);
      // відлив виступає на 6 см і має власну тінь
      if (h.sill !== false) { const u = 0.05, w = 0.06, sc = h.sill ?? '#8d9296'; F.quad([at(s0 - u, y0 - 0.03, -w), at(s1 + u, y0 - 0.03, -w), at(s1, y0 + 0.02, D), at(s0, y0 + 0.02, D)], f, sc, [K.paint], { seed }); F.quad([at(s0 - u, y0 - 0.07, -w), at(s1 + u, y0 - 0.07, -w), at(s1 + u, y0 - 0.03, -w), at(s0 - u, y0 - 0.03, -w)], f, sc, [K.paint], { n: N, seed }); }
      else F.quad([at(s0, y0, -e), at(s1, y0, -e), at(s1, y0, D), at(s0, y0, D)], f, rc, [rk], { n: [0, 1, 0], seed });
    }
    if (h.door) continue; if (h.blind) { F.quad([at(s0 - e, y0 - e, D), at(s1 + e, y0 - e, D), at(s1 + e, y1 + e, D), at(s0 - e, y1 + e, D)], [[s0, y0, 99, 0], [s1, y0, 99, 0], [s1, y1, 99, 0], [s0, y1, 99, 0]], col, kind, { n: N, seed }); continue; }
    F.quad([at(s0 - e, y0 - e, D), at(s1 + e, y0 - e, D), at(s1 + e, y1 + e, D), at(s0 - e, y1 + e, D)], [[0, 0, h.w, h.h], [h.w, 0, h.w, h.h], [h.w, h.h, h.w, h.h], [0, h.h, h.w, h.h]], h.col ?? '#3a3936', [h.kind ?? K.window, ...h.k], { n: N, seed, g: [h.i ?? 0, h.fl ?? 0, D, h.dark ?? 0] });
  }
}

/** Багатокутник, зсунутий усередину на d (обхід – як у вхідного) */
export function inset(poly, d) {
  const n = poly.length, A = poly.reduce((s, p, i) => { const q = poly[(i + 1) % n]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) > 0 ? 1 : -1;
  return poly.map((p, i) => { const a = poly[(i + n - 1) % n], b = poly[(i + 1) % n], u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - p[0], b[1] - p[1]], lu = Math.hypot(...u), lv = Math.hypot(...v), m = [-u[1] / lu * A, u[0] / lu * A], k = [-v[1] / lv * A, v[0] / lv * A], c = Math.max(0.35, 1 + m[0] * k[0] + m[1] * k[1]); return [p[0] + (m[0] + k[0]) / c * d, p[1] + (m[1] + k[1]) / c * d]; });
}

const GL = `
float hF(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float gGl,gSun; vec3 gEm; vec2 gTilt; float gRo; vec3 gTn;
/** Частка бруска завширшки 2t на відстані d від його осі; aa – розмір пікселя */
float brus(float d,float t,float aa){return clamp((t-d)/aa+.5,0.,1.);}
vec3 pane(vec2 p,vec2 wh,vec3 st,vec3 fc,vec3 id,vec3 T,vec3 V,vec3 N,float rec,float dark,float aa,float dist){
  bool ar=st.x<0.;float ra=-st.x,tl=ar?st.y:st.z/200.,cw=ar?wh.x*.5:wh.x/st.x,rh=ar||(st.y<2.5&&tl>.01)?0.:wh.y/st.y,x=mod(p.x,cw);
  float dx=min(x,cw-x),dy=rh>0.?min(mod(p.y,rh),rh-mod(p.y,rh)):min(min(p.y,wh.y-p.y),abs(p.y-wh.y*tl)),ex=min(p.x,wh.x-p.x),ey=min(p.y,wh.y-p.y);
  if(ar){float hc=wh.x*.5,R=(hc*hc+ra*ra)/(2.*ra);dx=abs(p.x-hc);if(p.y>wh.y-ra)ex=min(ex,R-length(p-vec2(hc,wh.y-R)));if(st.z>.01)dy=min(dy,abs(p.y-wh.y*st.z)+.014);}
  float m=max(max(brus(dx,.045,aa),brus(dy,.04,aa)),max(brus(ex,.085,aa),brus(ey,.085,aa)));m=mix(m,min(.62,.1/cw+.24/wh.y+.17/wh.x),smoothstep(.35,1.1,aa*2./cw));
  vec2 cell=vec2(floor(p.x/cw),rh>0.?floor(p.y/rh):step(wh.y*tl,p.y));float r=hF(id+.5),r2=hF(id.zxy+7.7);
  // сонце крізь товщу стіни: тінь укосу на рамі й склі
  float ln=dot(uSunDir,N);gSun=1.;if(ln>.02){vec2 o=p+vec2(dot(uSunDir,T),uSunDir.y)/ln*rec;vec2 q=smoothstep(vec2(-.04),vec2(.04),o)*smoothstep(vec2(-.04),vec2(.04),wh-o);gSun=q.x*q.y;}
  // кімната за склом: глибина, стеля, підлога; жалюзі й штори – у частини вікон
  float vn=max(-dot(V,N),.06);vec3 d=vec3(dot(V,T),V.y,vn);vec2 lo=vec2(-.2,-.95),hi=vec2(wh.x+.2,wh.y+.9);float slab=0.;if(wh.y>6.){lo.y=floor(p.y/2.5)*2.5;hi.y=lo.y+2.5;slab=smoothstep(.2,.14,min(p.y-lo.y,hi.y-p.y));}
  vec2 e=mix((lo-p)/min(d.xy,-1e-4),(hi-p)/max(d.xy,1e-4),step(0.,d.xy));float R=4.2+2.*r2,tz=R/vn,t=clamp(min(e.x,e.y),0.,tz);vec3 q=vec3(p,0.)+d*t;
  float wl=t==tz?.5:t==e.y?(d.y>0.?.82:.2):.44;vec3 room=mix(vec3(.62,.58,.5),vec3(.5,.56,.58),step(.5,fract(r2*7.)))*wl,day=room*exp(-q.z*.55)*.42;
  day=mix(day,vec3(.09,.088,.08),slab);float bl=step(.62,r)*(1.-step(6.,wh.y)),bh=wh.y*(1.-(.25+.75*fract(r*13.))*bl);float cur=bl*smoothstep(-aa,aa,p.y-bh);vec3 cloth=mix(vec3(.5,.47,.4),vec3(.42,.44,.45),fract(r2*3.))*(.8+.2*sin(p.x*42.)*smoothstep(.12,.02,aa));
  if(dark>.5){day*=.15;cur=0.;}
  vec3 g=mix(day,cloth*.5,cur*.8);g=mix(g,vec3(.045,.05,.055)+vec3(.08)*cur,smoothstep(120.,420.,dist)*.7);
  float on=step(.6,hF(id*1.7+3.1))*(1.-step(.5,dark)),k=hF(id.yzx+1.3);on*=smoothstep(.25+k*.5,.4+k*.5,uNight);
  vec3 lamp=mix(vec3(1.,.72,.4),mix(vec3(1.,.86,.66),vec3(.72,.86,1.),step(.86,k)),step(.55,k));gEm=(1.-m)*on*lamp*(mix(room*1.5*exp(-q.z*.18)*(1.+.8*smoothstep(1.,3.,q.y)),cloth*.9,cur))*(.55+.7*k);
  gGl=1.-m;gRo=mix(.05,.5,m);gTilt=(vec2(hF(id+vec3(cell,1.)),hF(id+vec3(cell.yx,5.)))-.5)*vec2(.022,.016)+(texture2D(uNoise,(p+id.xy*3.)/3.1).rg-.5)*.012;
  return mix(g,fc,m);
}
float seamL(float x,float w,float aa){return clamp((w-abs(x))/aa+.5,0.,1.)*min(1.,w*2.5/aa);}
float N2(vec2 q,int c){vec4 v=texture2D(uNoise,q);return c==0?v.r:c==1?v.g:v.b;}`;

/** Матеріал фасадів. tint.brick – цегла: колір із вершини, шов і розмір цеглини 25 × 6,5 см + шов 1 см */
export function facadeMaterial(shadow) {
  return worldMat({ roughness: 0.85 }, {
    vPars: 'attribute vec4 aCol,aF,aK,aG; varying vec3 vC; varying vec4 vF; varying vec3 vNw; flat varying vec4 vK,vG; flat varying float vS; flat varying vec2 vD;',
    vBegin: 'vC=aCol.rgb*aCol.rgb;vS=floor(aCol.a*255.+.5);vF=aF;vD=aF.zw;vK=aK;vG=aG;vNw=mat3(modelMatrix)*objectNormal;',
    fPars: `varying vec3 vC; varying vec4 vF; varying vec3 vNw; flat varying vec4 vK,vG; flat varying float vS; flat varying vec2 vD;${GL}${shadow?.glsl ?? ''}`,
    fColor: `{gGl=0.;gSun=1.;gEm=vec3(0.);gTilt=vec2(0.);gRo=.9;vec3 Nw=normalize(vNw),Tw=normalize(cross(vec3(0.,1.,0.),Nw)+vec3(1e-5,0.,0.)),V=vWP-cameraPosition;gTn=Tw;float dist=length(V);V/=max(dist,1e-3);
      vec2 p=vF.xy;float aa=max(max(fwidth(p.x),fwidth(p.y)),1e-4),kd=vK.x;vec3 c=vC;
      float g0=N2(vec2(vWP.x+vWP.z,vWP.y)/3.1,0),g1=N2(vec2(vWP.x-vWP.z,vWP.y*.8)/17.,1),st=N2(vec2(p.x*.31+vS*.13,vWP.y*.011),1);
      if((kd>.5&&kd<1.5)||(kd>8.5&&kd<9.5)){c=pane(p,vD,kd>8.?vec3(-vK.y,vK.z,vK.w)/200.:vK.yzw,vC,vec3(vG.xy,vS),Tw,V,Nw,vG.z,vG.w,aa,dist);}
      else{
        float below=vF.z,z=p.y;
        bool drawn=(kd>3.5&&kd<4.5)||(kd>7.5&&kd<8.5);if(drawn){ // стіна з намальованими вікнами: s0, крок сітки, поверх – у vG
          float s0=vG.x,nb=floor(vG.y),fh=vG.z,w=vK.y>0.?vK.y/64.:2.7,pt=vK.z>0.?vK.z/64.:2.95,k=floor((p.x-s0)/pt),fl=floor(z/fh);vec2 q=vec2(p.x-s0-k*pt,z-fl*fh-vG.w),wh=vec2(w,vK.w>0.?vK.w/64.:3.);below=q.y<0.?-q.y:99.;
          vec2 in_=clamp(min(q,wh-q)/aa+.5,0.,1.);float hole=in_.x*in_.y*step(0.,k)*step(k,nb-1.);
          if(hole>.003){float vn=max(-dot(V,Nw),.08);vec2 e=q+vec2(dot(V,Tw),V.y)/vn*.3;vec2 b=clamp(min(e,wh-e)/aa+.5,0.,1.);float gl=b.x*b.y;vec3 pc=pane(clamp(e,vec2(.001),wh-.001),wh,w<2.2?vec3(2.,2.,142.):vec3(3.,2.,110.),vec3(.042,.041,.037),vec3(k,fl,vS),Tw,V,Nw,.3,0.,aa,dist);
            float ln=dot(uSunDir,Nw),lit=gSun;gSun=mix(.45,lit,gl);c=mix(vC*.8,pc,gl);gGl*=gl*hole;gEm*=gl*hole;gRo=mix(.9,gRo,gl*hole);gTilt*=gl*hole;gSun=mix(1.,gSun,hole);c=mix(vC,c,hole);if(hole>.99)below=99.;}
        }
        float solid=1.-step(.01,gGl);
        if(kd<.5||(kd>3.5&&kd<4.5&&solid>.5)){ // теразитова штукатурка: шви бетонування, патьоки під відливами й парапетом, волога внизу
          float run=smoothstep(.42,.72,st+.12*g1)*exp(-max(below,0.)*.55),edge=exp(-max(below,0.)*3.2);c*=(.86+.2*g1)*(.93+.14*g0);c*=1.-.42*run-.16*edge*(.4+st);c=mix(c,c*vec3(.93,.86,.76),run*.6);
          c*=1.-.24*smoothstep(1.6,.1,z+g1*1.2)*step(-3.,z);c*=1.-.1*seamL(mod(z+.02,5.)-.02,.018,aa)*smoothstep(.2,.02,aa);c*=mix(1.,.74,uWet*(.5+.5*st));}
        else if((kd>4.5&&kd<5.5)||kd>9.5||(kd>7.5&&kd<8.5&&solid>.5)){ // цегла: ланцюгова кладка, розшивка
          float ch=.075,cl=.26,ro=floor(z/ch);vec2 b=vec2(p.x+mod(ro,2.)*cl*.5,z);vec2 id=vec2(floor(b.x/cl),ro),f=vec2(mod(b.x,cl),mod(b.y,ch));float j=max(seamL(min(f.x,cl-f.x),.006,aa),seamL(min(f.y,ch-f.y),.006,aa)),n=hF(vec3(id,vS)),fade=smoothstep(.09,.02,aa);
          bool pt=kd>9.5;c*=mix(1.,pt?.88+.2*n:.72+.5*n,fade)*(.82+.34*g1);c=mix(c,pt?c*.72:vec3(.36,.33,.29)*(.8+.3*g1),j*.75*mix(.35,1.,fade));c*=1.-.3*smoothstep(.5,.74,st)*exp(-max(below,0.)*.6);c*=1.-.22*smoothstep(1.2,.1,z+.9+g1);c*=mix(1.,.66,uWet*.8);}
        else if(kd>5.5&&kd<6.5){c*=(.86+.22*g1)*(.92+.16*g0);c*=1.-.36*smoothstep(.46,.74,st)*exp(-max(below,0.)*.7);c*=mix(1.,.74,uWet*.7);}
        else if(kd>1.5&&kd<2.5){c*=.62+.5*g1+.24*g0;c*=1.-.3*smoothstep(.5,.7,N2(vWP.xz/23.,2));c*=1.-.3*seamL(mod(p.x,1.1)-.55,.012,aa)*smoothstep(.3,.05,aa);c*=mix(1.,.6,uWet);gRo=mix(.95,.35,uWet);}
        else if(kd>6.5&&kd<7.5){c*=.8+.34*g1;float s=mod(p.x,.62)-.31;c*=1.-.35*seamL(s-.03,.02,aa)+.2*seamL(s,.014,aa);gRo=.5;c*=mix(1.,.8,uWet);}
        else if(kd>2.5&&kd<3.5){c*=.82+.3*g1;gRo=.55;}
      }
      diffuseColor.rgb=c;}`,
    fRough: 'roughnessFactor=mix(gRo,gRo*.75,uWet*(1.-gGl));metalnessFactor=0.;',
    fNormal: 'if(gGl>.01){normal=normalize(normal+mat3(viewMatrix)*(gTn*gTilt.x+vec3(0.,1.,0.)*gTilt.y)*gGl);}',
    fSpec: 'material.specularColor=mix(material.specularColor,vec3(.115,.125,.13),gGl);material.diffuseColor*=1.-.25*gGl;',
    // довкола площі – бруківка, а не трава: відбите знизу світло нейтральне, стеля проїзду – сіра
    fIbl: 'iblIrradiance=mix(iblIrradiance,dot(iblIrradiance,vec3(.34,.33,.33))*vec3(1.05,1.,.93),.35+.65*smoothstep(.1,-.5,normalize(vNw).y))+uSunCol*max(uSunDir.y,0.)*.3*smoothstep(-.3,-.9,normalize(vNw).y)*cloudShade(vWP);',
    fSun: shadow ? 'gSun*bigShade(vWP)' : 'gSun', fEmit: 'totalEmissiveRadiance+=gEm;', fOut: 'diffuseColor.rgb*=(1.-gGl)*(vK.x>1.5&&vK.x<2.5?0.:exp(-max(vF.y,0.)/11.));'
  }, shadow?.uniforms ?? {});
}
