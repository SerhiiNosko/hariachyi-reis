// Державні прапори вздовж дороги: щогли йдуть у спільний реквізит, полотна – один набір екземплярів (одна команда малювання).
// Синє вгорі, жовте внизу, 2 : 3, #0057B7 і #FFD700. Полотно тягнеться за вітром і трохи розвернуте до водія.
import * as THREE from 'three';
import { YARD, SPUR } from './roads.js';
import { U, worldMat } from './shared.js';

const zinc = { rough: 0.4, metal: 0.5 }, gold = { rough: 0.3, metal: 0.8 }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
/** Кут полотна: за вітром, але не більше ніж на 0,6 рад ближче до «впоперек дороги», щоб прапор було видно з кабіни */
export function flagTurn(road, wind = U.uWind.value) {
  const a = Math.atan2(-wind.y, wind.x), d = [road, road + Math.PI].map(h => wrap(h - a)).sort((p, q) => Math.abs(p) - Math.abs(q))[0];
  return a + Math.max(-0.6, Math.min(0.6, d));
}

/** Розставити щогли. homes і houses – садиби й міські будинки з settlement.js. Повертає [{ x, y, z, h, size, kind }], y – верх полотна, size – його висота, м */
export function placeFlags(ctx, { homes = [], houses = [] } = {}, taken = []) {
  const { roads, terrain, props, colliders, signs, atlas } = ctx, { L } = roads, flags = [], o = {}, F = atlas.face;
  const clear = (x, z, own) => { const q = roads.nearestRing(x, z, 40); if (q && q.dist < 8.4) return false; for (const f of roads.branches) { const { u, b } = roads.local(f, x, z); if (b > -4 && b < f.len + 2 && Math.abs(u) < 8) return false; } return taken.every(t => (own && t.x === own.x && t.z === own.z) || (t.x - x) ** 2 + (t.z - z) ** 2 > (t.r + 0.6) ** 2); };
  /** Точка з пікетом: nearestRing повертає ще й власні x, z – точку осі, тож беремо лише потрібне */
  const ring = (x, z) => { const { s, lat, dist } = roads.nearestRing(x, z, 60) ?? { s: 0, lat: 1e9, dist: 1e9 }; return { x, z, s, lat, dist }; };
  /** Щогла H м із полотном size × 1,5 size; road – курс дороги, з якої дивляться */
  function pole(kind, x, z, road, H, size, y = terrain.heightAt(x, z)) {
    const b = props.at(x, z), r = 0.028 + H * 0.0055; b.push(x, y, z, 0).lathe(0, -0.4, 0, [[r * 1.25, 0], [r, 0.5], [r * 0.6, H + 0.4]], 8, '#e4e7e8', zinc).lathe(0, H, 0, [[r * 0.6, 0], [r * 1.5, 0.06], [r * 1.2, 0.15], [0, 0.2]], 8, '#d8a92c', gold).pop();
    colliders.add(x, z, 0.12, 0.12, 0, 'barrier'); flags.push({ x, y: y + H - 0.12, z, h: flagTurn(road), size, kind }); taken.push({ x, z, r: 1 });
  }
  const beside = (kind, s0, dir, H, size) => { for (let k = 0; k < 24; k++) { const s = s0 + dir * (k >> 2) * 7, lat = dir * (10.6 + (k % 4) * 1.1), p = roads.at(s, lat, o); if (roads.bridgeAt(s) || !clear(p.x, p.z)) continue; pole(kind, p.x, p.z, p.h, H, size); return true; } return false; };

  for (const z of roads.zones) if (z.kind === 'town') {
    for (const dir of [1, -1]) beside('entry', z.s - dir * (z.half - 9), dir, 8, 1.7);
    if (z.village) {                                       // чотири подвір'я, по два з боку, рознесені вздовж вулиці
      for (const side of [1, -1]) {
        const row = homes.map(q => { const c = Math.cos(q.a), w = Math.sin(q.a), x = q.x - 9.7 * c + 7 * w, z1 = q.z + 9.7 * w + 7 * c; return ring(x, z1); }).filter(q => q.dist > 10 && q.dist < 17 && q.lat * side > 0 && Math.abs(roads.wrapD(q.s, z.s)) < z.half - 40 && clear(q.x, q.z)).sort((p, q) => roads.wrapD(p.s, q.s));
        for (const k of [0.25, 0.75]) { const q = row[Math.floor(row.length * k)]; if (q) pole('home', q.x, q.z, roads.at(q.s, 0, o).h, 5.6, 1.1); }
      }
    } else {                                               // школа в кожному місті: найближчий до середини будинок першого ряду
      const row = houses.map(q => ({ ...q, ...ring(q.x, q.z) })).filter(q => q.dist < 50 && ring(q.x + Math.sin(q.a) * q.d / 2, q.z + Math.cos(q.a) * q.d / 2).dist < q.dist - q.d / 2 + 1.5 && !roads.plazas.some(t => Math.abs(roads.wrapD(q.s, t.s)) < t.half + 60) && Math.abs(roads.wrapD(q.s, z.s)) < z.half - 60).sort((p, q) => Math.abs(roads.wrapD(p.s, z.s)) - Math.abs(roads.wrapD(q.s, z.s)));
      for (const q of row) { const c = Math.cos(q.a), s = Math.sin(q.a), P = (u, v) => [q.x + c * u + s * v, q.z - s * u + c * v], [x, zz] = P(7.6, q.d / 2 + 3.4), [sv, sy] = q.sign ?? [q.d / 2 + 0.35, 3.55]; if (!clear(x, zz, q)) continue; pole('school', x, zz, roads.at(q.s, 0, o).h, 8, 1.6); const [a, e] = P(0, sv), y = q.y + sy; signs.add(F.label('ШКОЛА', '#1f4e79', '#ffffff'), a, y, e, q.a, 3.4); props.at(a, e).push(a, y, e, q.a).box(0, -0.6, -0.16, 3.6, 1.2, 0.26, '#dfe3e4', { rough: 0.7 }).pop(); break; }
    }
  }
  for (const f of roads.sites) if (f.campus) { const m = roads.map.places.find(p => p.campus); if (m) { const h = Math.atan2(m.at[0] - m.face[0], m.at[1] - m.face[1]), c = Math.cos(h), s = Math.sin(h); for (const e of [-1, 1]) { const u = e * 15, v = -17, x = m.at[0] + c * u + s * v, z = m.at[1] - s * u + c * v; pole('campus', x, z, h, 8, 1.6); } } }
    else { const w = f.world(19.4, SPUR + 2.6); if (YARD.u1 > 20) pole('yard', w.x, w.z, f.heading, 11, 2, f.y); }
  for (const b of roads.bridges) if (b.big && b === roads.bridges.find(q => q.big)) for (const e of [-1, 1]) { const p = roads.at(b.s, e * 7.52, o); pole('bridge', p.x, p.z, p.h, 7.5, 1.6, b.y); }
  return flags;
}

/** Полотна: хвиля біжить від щогли, під власною вагою край трохи провисає */
export function flagsMesh(flags, low) {
  const g = new THREE.PlaneGeometry(1.5, 1, low ? 7 : 18, low ? 1 : 5); g.translate(0.77, -0.5, 0);
  const m = new THREE.InstancedMesh(g, worldMat({ roughness: 0.75, side: THREE.DoubleSide }, {
    vPars: 'varying float vFy;',
    vNormal: 'float fA=smoothstep(0.,.7,position.x),fP=position.x*6.6-uTime*4.8+position.y*1.3+instanceMatrix[3].x*.7+instanceMatrix[3].z*.31;objectNormal=normalize(vec3(-.5*fA*cos(fP),-.1*cos(fP)*fA,1.));',
    vBegin: 'vFy=position.y;transformed.z+=fA*(.085*sin(fP)+.025*sin(fP*2.3+1.));transformed.y-=position.x*fA*(.05+.03*sin(uTime*.7+instanceMatrix[3].x));transformed.x-=.04*fA*(.5+.5*sin(uTime*1.1+instanceMatrix[3].z));',
    fPars: 'varying float vFy;', fColor: 'diffuseColor.rgb=mix(vec3(1.,.6795,0.),vec3(0.,.0953,.4735),smoothstep(-.505,-.495,vFy))*mix(1.,.82,uWet);', fEmit: 'totalEmissiveRadiance+=diffuseColor.rgb*(.05+.13*uNight);'
  }), flags.length), t = new THREE.Object3D();
  flags.forEach((f, i) => { t.position.set(f.x, f.y, f.z); t.rotation.y = f.h; t.scale.setScalar(f.size); t.updateMatrix(); m.setMatrixAt(i, t.matrix); });
  m.name = 'flags'; m.frustumCulled = false; m.receiveShadow = true; m.matrixAutoUpdate = false; return m;
}
