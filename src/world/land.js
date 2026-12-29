// Використання землі: забудова, лісосмуги, берег – ваги для матеріалу рельєфу й розстановки рослин. Чистий модуль.
import { clamp, noise2, smoothstep } from './noise.js';
export function landUse(roads) {
  const { mainShore, shore, streamAt } = roads.rivers;
  const towns = [];
  for (const s of roads.sites) { const w = s.world(-20, 126); towns.push({ x: w.x, z: w.z, r: 330 }); }
  for (const z of roads.zones) if (z.kind === 'town') { const o = {}; for (let d = -z.half + 40; d <= z.half - 40; d += 90) { roads.at(z.s + d, 0, o); towns.push({ x: o.x, z: o.z, r: z.village ? 150 : 120 }); } }
  for (const q of roads.map.quarters ?? []) { const a = roads.nearestRing(...q.from).s, len = ((roads.nearestRing(...q.to).s - a) % roads.L + roads.L) % roads.L, o = {}; for (const side of q.side ? [q.side] : [1, -1]) for (let d = 0; d <= len; d += 60) { roads.at(a + d, side * (q.rows[0] + q.rows.at(-1)) / 2, o); towns.push({ x: o.x, z: o.z, r: (q.rows.at(-1) - q.rows[0]) / 2 + 60, quarter: true }); } }      // спальні райони: двори, а не рілля
  for (const p of roads.map.places ?? []) if (p.square) { const q = roads.plazas.find(t => t.id === p.id); for (const [u, v, r] of [[-90, 130, 190], [90, 130, 190], [0, -120, 230]]) towns.push({ x: q.x + q.ux * u + q.vx * v, z: q.z + q.uz * u + q.vz * v, r }); } else if (p.at) towns.push({ x: p.at[0], z: p.at[1], r: p.r + (p.w ?? 0) + 34 });      // навколо споруд – трава, а не рілля
  for (const p of roads.map.places ?? []) if (p.meadow) towns.push({ x: (p.at[0] + p.face[0]) / 2, z: (p.at[1] + p.face[1]) / 2, r: p.meadow });   // між спорудою й дорогою – луг: соняшники її затуляли б
  /** 0 – поле, 1 – забудова. quarters = false – без спальних районів при трасі: щити на узбіччі їм не заважають */
  function settled(x, z, quarters = true) { let v = 0; for (let i = 0; i < towns.length; i++) { const t = towns[i]; if (t.quarter && !quarters) continue; const dx = x - t.x, dz = z - t.z; if (Math.abs(dx) > t.r * 1.3 || Math.abs(dz) > t.r * 1.3) continue; v = Math.max(v, 1 - smoothstep(t.r * 0.8, t.r * 1.2, Math.hypot(dx, dz) + 18 * noise2(x / 60, z / 60, 21))); } return v; }
  /** Природний ліс і чагарник: рідкі масиви далі від дороги та вздовж берега */
  function wood(x, z, y) { const d = shore(x, z); const a = smoothstep(0.34, 0.52, noise2(x / 520 + 9, z / 520, 31) + 0.25 * noise2(x / 130, z / 130, 32)); const bank = d > 12 && d < 130 ? 0.8 * smoothstep(0.0, 0.35, noise2(x / 150, z / 150, 33)) : 0; return d < 12 || onHill(x, z) ? 0 : Math.max(a, bank); }
  const pineAt = []; for (const p of roads.map.pines ?? []) { const c = roads.nearestRing(...p.near).s, o = {}; for (let d = -p.half; d <= p.half; d += 40) { roads.at(c + d, 0, o); pineAt.push({ x: o.x, z: o.z, r: p.depth }); } }
  /** Сосновий бір уздовж дороги */
  function pine(x, z) { let v = 0; for (let i = 0; i < pineAt.length; i++) { const t = pineAt[i], dx = x - t.x, dz = z - t.z, R = t.r * 1.2; if (dx > R || dx < -R || dz > R || dz < -R) continue; v = Math.max(v, 1 - smoothstep(t.r * 0.86, R, Math.hypot(dx, dz) + 22 * noise2(x / 45, z / 45, 24))); } return v; }
  /** Діброва: еліпси з regions/<id>.js (woods), край рваний. 0…1 */
  const oaks = (roads.map.woods ?? []).map(w => ({ ...w, c: Math.cos(w.turn ?? 0), s: Math.sin(w.turn ?? 0) }));
  function oak(x, z) { let v = 0; for (const w of oaks) { const dx = x - w.at[0], dz = z - w.at[1], p = (dx * w.c + dz * w.s) / w.a, q = (-dx * w.s + dz * w.c) / w.b, e = p * p + q * q; if (e < 1.7) v = Math.max(v, 1 - smoothstep(0.88, 1.12, Math.sqrt(e) + 0.09 * noise2(x / 45, z / 45, 26))); } return v; }
  const holds = [...(roads.map.places ?? []).filter(p => p.at && !p.square).map(p => { const dx = p.at[0] - p.face[0], dz = p.at[1] - p.face[1], l = Math.hypot(dx, dz), m = p.mid ?? 0; return { x: p.at[0] + dx / l * m, z: p.at[1] + dz / l * m, r: p.r + (p.w ?? 0) + 6 }; })];
  /** Місце зайняте впізнаваною спорудою */
  const held = (x, z, m = 0) => { if (roads.reserved(x, z, Math.max(0, m))) return true; if (roads.onExit(x, z, m > 0 ? 3 : 1.5)) return true; for (let i = 0; i < holds.length; i++) { const t = holds[i]; if ((t.x - x) ** 2 + (t.z - z) ** 2 < (t.r + m) ** 2) return true; } return m > -8 && (!!roads.plazaAt(x, z, m) || !!roads.campusAt(x, z, m)); };
  const onHill = (x, z, m = 1.05, id) => { for (const f of roads.map.hills ?? []) if (f.rise > 30 && (!id || f.id === id) && ((x - f.at[0]) / f.a) ** 2 + ((z - f.at[1]) / f.b) ** 2 < m * m) return true; return false; };
  const views = (roads.map.places ?? []).filter(p => p.view).map(p => { const q = roads.nearestRing(...p.at), k = Math.sign(q.lat) * 6; return { x: p.at[0], z: p.at[1], r: p.viewR ?? 78, a: { ...roads.at(q.s - p.view, k, {}) }, b: { ...roads.at(q.s + p.view, k, {}) } }; }), turn = (a, b, x, z) => (b.x - a.x) * (z - a.z) - (b.z - a.z) * (x - a.x);
  /** Просвіт до споруди: трикутник між нею й дорогою та сам пагорб. Дерев тут не садимо */
  const inView = (x, z) => views.some(v => { if ((x - v.x) ** 2 + (z - v.z) ** 2 < v.r * v.r) return true; const p = turn(v.a, v.b, x, z), q = turn(v.b, v, x, z), r = turn(v, v.a, x, z); return (p >= 0 && q >= 0 && r >= 0) || (p <= 0 && q <= 0 && r <= 0); });
  /** Що тут на карті: 0 – поле, 1 – ліс, 2 – вода, 3 – забудова. Нічого не зберігає */
  const kindAt = (x, z) => (shore(x, z) < 0 ? 2 : settled(x, z) > 0.5 ? 3 : Math.max(wood(x, z, 0), pine(x, z), oak(x, z)) > 0.5 ? 1 : 0);
  function pack(x, z, y, dat, o) { dat[o] = settled(x, z) * 255; dat[o + 1] = Math.max(wood(x, z, y) * (1 - settled(x, z)), pine(x, z), oak(x, z)) * 255; const m = mainShore(x, z), q = streamAt(x, z).d; dat[o + 2] = clamp(Math.max(1 - (m + 6) / 34, 0.62 * (1 - (q - 1) / 8)), 0, 1) * 255; }
  /** Будь-який ліс із карти: бір чи діброва */
  const forest = (x, z) => Math.max(pine(x, z), oak(x, z));
  return { settled, wood, pine, oak, forest, held, onHill, inView, kindAt, pack };
}
