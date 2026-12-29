// Середина доріг 2 + 2 (lanes.js): бетонний бар'єр між зустрічними потоками, штрихований клин на переходах 1 + 1 ↔ 2 + 2 і знаки біля них.
import { TAPER } from './lanes.js';
import { T } from './surfaces.js';

export const BARRIER = 0.8, STEP = 8, NOSE = 6;      // висота бар'єра, крок ланки, скіс на початку, м
const PROFILE = [[0.3, 0], [0.3, 0.08], [0.13, 0.33], [0.08, BARRIER]];      // півширина на висоті
/** Де стоїть бар'єр: [{ s0, s1 }] – між переходами */
export const barriers = roads => roads.spans.map(q => ({ s0: q.s0 + TAPER, s1: q.s1 - TAPER }));

/** sign(s, dir, faces, lat, size) – знак на узбіччі, stand(x, z, h, faces, size) – де завгодно */
export function buildMedian({ roads, props, decals, colliders, atlas }, { sign, stand }) {
  const o = {}, a = {}, b = {}, F = atlas.face, look = { tex: T.concrete, rough: 0.92, scale: 3 }, { axisAt, edgeAt } = roads;
  for (const { s0, s1 } of barriers(roads)) {
    const n = Math.ceil((s1 - s0) / STEP), l = (s1 - s0) / n;
    for (let i = 0; i < n; i++) {
      const s = s0 + (i + 0.5) * l; axisAt(s, 0, o); axisAt(s - l / 2, 0, a); axisAt(s + l / 2, 0, b); const P = props.at(o.x, o.z); P.push(0, 0, 0, 0);
      // ланка від a до b: перерізи стають рівно на осі, тож між ланками немає щілин; на кінцях бар'єр сходить у землю
      const cut = (p, k) => [-1, 1].map(e => PROFILE.map(([w, y]) => [p.x + Math.cos(p.h) * e * w, p.y + y * k, p.z - Math.sin(p.h) * e * w])), A = cut(a, i ? 1 : 0.1), B = cut(b, i < n - 1 ? 1 : 0.1);
      for (let q = 0; q + 1 < PROFILE.length; q++) { P.quad(B[1][q], A[1][q], A[1][q + 1], B[1][q + 1], '#b9b6ad', look); P.quad(A[0][q], B[0][q], B[0][q + 1], A[0][q + 1], '#b9b6ad', look); }
      P.quad(A[0][3], B[0][3], B[1][3], A[1][3], '#c4c1b8', look); P.pop(); colliders.add(o.x, o.z, 0.3, l / 2, o.h, 'barrier');
    }
  }
  for (const q of roads.spans) for (const e of [1, -1]) {
    // e = 1 – початок відрізка за пікетом, −1 – кінець; d – метри від вузького місця
    const at = d => (e > 0 ? q.s0 + d : q.s1 - d), row = (d, lat) => { axisAt(at(d), lat, o); return [o.x, o.y, o.z]; };
    for (let d = 20; d < TAPER - 3; d += 4) { const w = edgeAt(at(d)) - 0.25; if (w < 0.8) continue; const len = 1.6 * w, end = Math.min(d + len, TAPER - 1); if (end - d < len * 0.98) continue; for (let i = 0; i < 4; i++) { const u = [i / 4, (i + 1) / 4], P = (k, g) => row(d + (end - d) * k + g, w * (2 * k - 1)); decals.add([P(u[0], 0), P(u[0], 0.6), P(u[1], 0.6), P(u[1], 0)]); } }
    axisAt(at(TAPER - 1.5), 0, o); stand(o.x, o.z, e > 0 ? o.h : o.h + Math.PI, [[F.passRight()]]);      // 4.7 перед бар'єром: видно тому, хто під'їжджає до розділеної частини
    sign(at(8), e, [[F.laneStart()]]); sign(at(TAPER + 150), -e, [[F.laneEnd()], [F.ahead(150), 0.8]]);
  }
}
