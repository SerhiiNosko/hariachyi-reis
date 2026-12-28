// Вм'ятини інших машин: до двох на машину. Чистий модуль. Удар приходить із crash.js (knocks), малює його шейдер у models/materials.js.
// Вм'ятина – { x, z, a, half, depth }: точка на борту в координатах моделі (x праворуч, ніс у бік −z), a – кут напряму всередину кузова (cos a, sin a), slip – 0 удар прямо, 1 трохи навскіс, 2 більше ковзом (подряпини довші й рівніші), half – піврозмах дотику вздовж борту, м, depth – глибина, м.
export const DEPTH = { car: 0.03, van: 0.027, tractor: 0.022, bus: 0.02, truck: 0.02 }, DEEPEST = 0.55, SCRATCH = 0.012;   // м на 1 м/с зміни швидкості; найглибше; подряпина без вм'ятини
/** Глибина за зміною швидкості машини dv, м/с */
export const depthOf = (kind, dv) => Math.min(DEEPEST, SCRATCH + Math.max(0, dv - 0.6) * (DEPTH[kind] ?? DEPTH.car));
/** k – { u, f, nu, nf, dv, half } із crash.js: точка праворуч/уперед, нормаль від перешкоди до машини. Змінює c.dents, збільшує c.dentsN (нове малювання) */
export function dent(c, k) {
  const b = c.body ?? c.k, nx = k.nu, nz = -k.nf, n = Math.hypot(nx, nz) || 1, depth = depthOf(c.kind, k.dv); let x = k.u, z = -k.f;
  // точка дотику – на поверхні кузова, а не всередині
  const cx = nx / n, cz = nz / n, off = -(b.hw * Math.abs(cx) + b.hl * Math.abs(cz)) - (x * cx + z * cz); x += cx * off; z += cz * off; x = Math.max(-b.hw, Math.min(b.hw, x)); z = Math.max(-b.hl, Math.min(b.hl, z));
  const list = c.dents ??= [], a = Math.atan2(cz, cx), slip = Math.min(2, Math.round(2.4 * (k.slip ?? 0) / ((k.slip ?? 0) + k.dv + 0.1))), half = Math.min(3.5, Math.max(0.12, k.half ?? 0.4)), same = list.find(d => Math.hypot(d.x - x, d.z - z) < 0.6 + (d.half + half) * 0.5 && Math.cos(d.a - a) > 0.7);
  if (same) { same.depth = Math.min(DEEPEST, Math.max(same.depth, depth) + Math.min(same.depth, depth) * 0.25); same.half = Math.max(same.half, half); same.slip = Math.max(same.slip ?? 0, slip); }
  else if (list.length < 2) list.push({ x, z, a, slip, half, depth }); else { const i = list[0].depth < list[1].depth ? 0 : 1; if (list[i].depth >= depth) return; list[i] = { x, z, a, slip, half, depth }; }
  c.dentsN = (c.dentsN ?? 0) + 1;
}
/** У чотири числа для шейдера: x, z, кут + 2π · slip, ⌊half·8⌋ + depth */
export function pack(d, out, i) { if (!d) { out[i] = out[i + 1] = out[i + 2] = out[i + 3] = 0; return; } out[i] = d.x; out[i + 1] = d.z; out[i + 2] = Math.max(-3.13, Math.min(3.13, d.a)) + Math.PI * 2 * (d.slip ?? 0); out[i + 3] = Math.floor(d.half * 8) + d.depth; }
