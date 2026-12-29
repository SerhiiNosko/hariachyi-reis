// Кінець бічного плеча перехрестя, далі якого автопоїздові не можна (junctions[].ends у regions/*.js, форма – TURN у hubs.js):
// габаритні ворота за розворотним майданчиком ('gate') і посадка, за яку повертає дорога. Знаки ставить roadside.js. Легкові й автобуси проїжджають, балка воріт тверда для вантажівки.
import { heap } from './verge.js';
import { hash2 } from './noise.js';
import { T } from './surfaces.js';

export const CLEAR = 3.5, POST = 5.1;                   // висота на знаку, м; стовпи воріт від осі, м: за крайовою лінією, на узбіччі
const OAK = 1, ACACIA = 2, BIRCH = 3, SHRUB = 4, MAPLE = 7, KINDS = [OAK, MAPLE, ACACIA, OAK, BIRCH];
/** Посадка обабіч повороту: [x, z, порода, масштаб, найближче до осі]. Густіша всередині дуги: саме вона ховає місце, де зникає потік */
export function plantTurn(roads, f, low = false) {
  const e = f.end, out = [], o = {}, put = (d, u, sp, sc) => { roads.armAt(f, d, u, o); out.push([o.x, o.z, sp, sc, 6.6]); }, h = (i, j) => hash2(i * 7 + j, f.o.x + f.o.z + f.heading * 50, 33);
  const from = f.len - 4, to = f.len + e.tail, row = (u, step, k, bush) => { for (let d = from, i = 0; d < to; d += step, i++) { const q = h(i, k); put(d + 2.4 * (q - 0.5), e.side * (u + 1.6 * h(i, k + 1)), KINDS[Math.floor(h(i, k + 2) * KINDS.length)], 0.62 + 0.3 * q); if (bush) put(d + step / 2, e.side * (u - 0.8 * Math.sign(u)), SHRUB, 0.8 + 0.5 * h(i, k + 3)); } };
  row(9.4, low ? 9 : 6.8, 10, !low); if (!low) { row(14.5, 11, 20, false); row(-11, 13, 30, true); }
  // за кінцем дороги – кілька дерев упоперек
  roads.armAt(f, to, 0, o); const c = Math.cos(o.heading), s = Math.sin(o.heading), X = o.x, Z = o.z; for (let i = -1; i <= 1; i++) { const u = i * 5, d = 6 + 2 * h(i + 5, 40); out.push([X + c * u - s * d, Z - s * u - c * d, i ? OAK : MAPLE, 0.75, 6.6]); }
  return out;
}
/** Зачинені двостулкові ворота господарства й по прольоту огорожі обабіч; у кар'єрі за ними – купи щебеню */
function closeYard({ roads, terrain, props, colliders }, f, taken) {
  const v = f.end.stop, p = f.world(0, v), y = f.at(v), b = props.at(p.x, p.z), paint = { rough: 0.55, metal: 0.3 }, conc = { tex: T.concrete, rough: 0.95, scale: 3 }, WING = 9, X = POST - 0.2; b.push(p.x, y, p.z, f.heading);
  for (const e of [-1, 1]) {
    b.box(e * POST, -0.5, 0, 0.42, 2.75, 0.42, '#c9c5b8', conc);
    for (const h of [0.25, 1.05, 1.85]) b.box(e * X / 2, h, 0, X - 0.08, 0.07, 0.07, '#2f6b52', paint); for (let i = 0; i <= 8; i++) b.box(e * (0.06 + i * (X - 0.12) / 8), 0.25, 0, i % 8 ? 0.035 : 0.08, 1.67, i % 8 ? 0.035 : 0.08, '#2f6b52', paint);
    // огорожа: плити на стовпчиках, низ – по землі
    for (let i = 0; i < 3; i++) { const u = e * (POST + 0.2 + (i + 0.5) * WING / 3), w = f.world(u, v), g = terrain.heightAt(w.x, w.z) - y; b.box(u, g - 0.4, 0, WING / 3, 2.3, 0.12, '#bdb9ad', conc).box(u + e * WING / 6, g - 0.4, 0, 0.2, 2.5, 0.2, '#a9a59a', conc); }
  }
  b.pop(); colliders.add(p.x, p.z, POST + WING + 0.3, 0.25, f.heading, 'barrier'); for (const u of [-10, 0, 10]) { const w = f.world(u, v); taken.push({ x: w.x, z: w.z, r: 5 }); }
  if (f.id === 'quarry') for (const [u, d, R, H, c] of [[-11, 17, 6.5, 3.6, 0.36], [12, 22, 7.5, 4.2, 0.4], [-13, 36, 5.5, 3, 0.33]]) { const w = f.world(u, v + d); heap(props.at(w.x, w.z), w.x, terrain.heightAt(w.x, w.z), w.z, R, H, [c, c * 0.97, c * 0.9], 200 + d, 8); taken.push({ x: w.x, z: w.z, r: R + 1 }); }
}
export function buildTurns({ roads, terrain, props, colliders, signs, atlas, low }, { taken, garden }) {
  for (const f of roads.sides) if (f.end) {
    if (f.end.kind === 'yard') { closeYard({ roads, terrain, props, colliders }, f, taken); continue; }
    garden.push(...plantTurn(roads, f, low)); if (f.end.kind !== 'gate') continue;
    const v = f.end.stop, p = f.world(0, v), y = f.at(v), b = props.at(p.x, p.z), zinc = { rough: 0.42, metal: 0.75 }, W = 2 * POST, n = 14; b.push(p.x, y, p.z, f.heading);
    for (const e of [-1, 1]) { b.box(e * POST, -0.4, 0, 0.2, CLEAR + 0.78, 0.2, '#d9dcdc', zinc).box(e * POST, -0.4, 0, 0.6, 0.62, 0.6, '#b3b0a8', { tex: T.concrete, rough: 0.95, scale: 3 }); const w = f.world(e * POST, v); taken.push({ x: w.x, z: w.z, r: 1 }); }
    for (let k = 0; k < n; k++) b.box((k + 0.5) * W / n - POST, CLEAR, 0, W / n, 0.38, 0.18, k % 2 ? '#1b1b1b' : '#f0b400', { rough: 0.6 });
    b.pop(); colliders.add(p.x, p.z, POST + 0.1, 0.2, f.heading, 'barrier');
    // 3.18 над правою смугою з обох боків: зворотна сторона – для того, хто виїжджає
    for (const e of [1, -1]) { const w = f.world(e * 2.1, v - e * 0.13); signs.add(atlas.face.height(CLEAR), w.x, y + CLEAR + 0.84, w.z, f.heading + (e > 0 ? 0 : Math.PI), 0.9); }
  }
}
