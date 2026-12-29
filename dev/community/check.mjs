// Перевірка містечок студентів: node dev/community/check.mjs [тека]. Без параметра – community/ цього проєкту.
// Читає файли тими самими правилами, що й гра (src/world/community.js), потім у пам'яті ставить містечка на карту. Код студентів не запускає: у файлах лише дані.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'; import { join, resolve } from 'node:path'; import { fileURLToPath } from 'node:url';
import { LIMIT, MARKS, PLACES, readAll, toVillage } from '../../src/world/community.js';
import { REGIONS, createLayout } from '../../src/world/layout.js';
import { createCity } from '../../src/world/city.js'; import { createColliders } from '../../src/world/colliders.js'; import { Props } from '../../src/world/props.js'; import { buildRoadside } from '../../src/world/roadside.js'; import { buildSettlements } from '../../src/world/settlement.js';

const NEAR = 11.9;   // м: ближче до осі дороги прикмета не стає (ятки – 12, решта далі)
const clean = s => String(s).replace(/[\p{C}\s]+/gu, ' ').replaceAll('::', ': :').slice(0, 300);

/** Файли теки → { files: { шлях: текст }, problems }. Читаємо лише community/<тека>/town.json, решту називаємо зайвою */
export function readFolder(dir) {
  const files = {}, problems = [], bad = (file, text) => problems.push({ file, text }); if (!existsSync(dir)) return { files, problems };
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const path = `community/${e.name}`; if (e.name === '.DS_Store' || (['README.md', 'zrazok.json'].includes(e.name) && e.isFile())) continue;
    if (!e.isDirectory()) { bad(path, 'Цей файл лежить не там. Містечко має бути у власній теці: community/moie-mistechko/town.json.'); continue; }
    if (!/^[a-z0-9-]{2,30}$/.test(e.name)) bad(path, 'Назва теки – малими латинськими літерами, цифрами й дефісом, від 2 до 30 знаків: moie-mistechko.');
    const inside = readdirSync(join(dir, e.name), { withFileTypes: true }).filter(q => q.name !== '.DS_Store'), town = inside.find(q => q.name === 'town.json' && q.isFile());
    for (const q of inside) if (q !== town) bad(`${path}/${q.name}`, q.name.toLowerCase() === 'town.json' ? 'Файл має називатися рівно town.json, малими літерами.' : 'Зайвий файл: у теці містечка має бути тільки town.json.');
    if (!town) { if (!inside.length || !inside.some(q => q.name.toLowerCase() === 'town.json')) bad(path, 'У теці немає файла town.json.'); continue; }
    const f = join(dir, e.name, 'town.json'); if (statSync(f).size > LIMIT.bytes) bad(`${path}/town.json`, `Файл завеликий: можна до ${LIMIT.bytes / 1024} КБ. Лиши тільки поля зі зразка.`); else files[`${path}/town.json`] = readFileSync(f, 'utf8');
  }
  return { files, problems };
}

/** Регіон із додатковими містечками, без малювання. Дані регіону після побудови такі, як були */
export function buildRegion(id, extra = []) {
  const map = REGIONS[id], was = map.villages, nop = new Proxy({}, { get: () => () => nop }), face = new Proxy({}, { get: () => () => ({ a: 1, u0: 0, u1: 1, v0: 0, v1: 1 }) });
  map.villages = [...was ?? [], ...extra];
  try {
    const { roads, terrain, land } = createLayout(id), ctx = { roads, terrain, land, colliders: createColliders(), props: new Props(), decals: nop, wires: nop, city: createCity(), signs: { p: [], n: [], add() {} }, atlas: { face }, lamps: [], pools: [], heads: [], smoke: [], fires: [] };
    Object.assign(ctx, buildRoadside(ctx)); const { homes } = buildSettlements(ctx); return { roads, terrain, towns: ctx.towns, homes };
  } finally { map.villages = was; }
}
const corners = t => { const c = Math.cos(t.h), s = Math.sin(t.h); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [t.x + (a * t.w * c + b * t.d * s) / 2, t.z + (-a * t.w * s + b * t.d * c) / 2]); };
/** Чи перетинаються два прямокутники: осі поділу – сторони обох */
function hit(a, b) {
  const A = corners(a), B = corners(b); for (const h of [a.h, a.h + Math.PI / 2, b.h, b.h + Math.PI / 2]) { const u = [Math.cos(h), -Math.sin(h)], on = P => P.map(p => p[0] * u[0] + p[1] * u[1]), p = on(A), q = on(B); if (Math.max(...p) <= Math.min(...q) || Math.max(...q) <= Math.min(...p)) return false; } return true;
}
/** Найменша відстань від контуру споруди до осі дороги, м */
function toRoad(roads, t) { const P = corners(t); let m = 1e9; P.forEach(([x, z], i) => { const [p, q] = P[(i + 1) % 4]; for (let k = 0; k <= 10; k++) { const r = roads.nearestRing(x + (p - x) * k / 10, z + (q - z) * k / 10, 90); if (r) m = Math.min(m, r.dist); } }); return m; }

/** Чи стають містечка на карту. towns – результат readAll */
export function checkOnMap(towns) {
  const problems = [], good = [], say = (t, text) => problems.push({ file: t.file, text }), MOVE = 'Посунь її на 10–20 м (зміни "before" чи "after") або перенеси на інший бік.';
  for (const id of new Set(towns.map(t => PLACES[t.place].region))) {
    const map = REGIONS[id], mine = towns.filter(t => PLACES[t.place].region === id), row = t => { const { guest, ...v } = toVillage(map, t); return v; };   // без guest помилка не ховається
    const stands = []; for (const t of mine) {
      const v = row(t); try { buildRegion(id, [v]); stands.push(t); } catch (e) {
        const n = problems.length; if (/дорог/.test(e.message)) v.marks.forEach((m, i) => { try { buildRegion(id, [{ ...v, marks: [m] }]); } catch { say(t, `Прикмета ${i + 1} (${MARKS[m.kind].uk}) стоїть на дорозі. ${MOVE}`); } });
        if (problems.length === n) say(t, `Містечко не стає на карту, а чому, перевірка не зрозуміла (${e.message}). Напиши викладачеві.`);
      }
    }
    if (!stands.length) continue; const { roads, towns: built, homes } = buildRegion(id, stands.map(row));
    for (const t of stands) {
      const n = problems.length, own = built.filter(b => b.town === t.name), name = b => MARKS[b.kind]?.uk ?? b.kind;
      for (const b of own) { const d = toRoad(roads, b); if (d < NEAR) say(t, `Прикмета «${name(b)}» надто близько до дороги: ${d.toFixed(1)} м до середини, треба 12. ${MOVE}`); }
      for (const [i, b] of own.entries()) for (const o of built) if (o !== b && !(o.town === t.name && own.indexOf(o) < i) && hit(b, o)) say(t, `Прикмета «${name(b)}» налазить на сусіда: ${name(o)}, «${o.town.uk}». ${MOVE}`);
      for (const b of own) for (const p of map.places ?? []) if (p.at && Math.hypot(p.at[0] - b.x, p.at[1] - b.z) < (p.r ?? 0) + Math.hypot(b.w, b.d) / 2) say(t, `Прикмета «${name(b)}» налазить на споруду гри. ${MOVE}`);
      if (problems.length === n) { const [x, z] = PLACES[t.place].near; good.push({ file: t.file, name: t.name.uk, place: t.place, marks: t.marks.length, homes: homes.filter(h => Math.hypot(h.x - x, h.z - z) < PLACES[t.place].half + 80).length }); }
    }
  }
  return { problems, good };
}

/** Уся перевірка теки → { problems, good } */
export function check(dir) {
  const { files, problems } = readFolder(dir), taken = Object.values(REGIONS).flatMap(m => [...(m.villages ?? []).map(v => v.name), ...m.sites.map(s => s.city), ...(m.sides ?? []).map(s => s.to)]).filter(Boolean).map(n => n.uk);
  const read = readAll(files, [...new Set(taken)]), map = checkOnMap(read.towns); return { problems: [...problems, ...read.problems, ...map.problems], good: map.good };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { problems, good } = check(resolve(process.argv[2] ?? fileURLToPath(new URL('../../community', import.meta.url)))), by = new Map(problems.map(p => [p.file, problems.filter(q => q.file === p.file)]));
  for (const g of good) console.log(`✓ ${clean(g.file)}\n    «${g.name}» стоїть на місці № ${g.place}: прикмет ${g.marks}, хат довкола ${g.homes}`);
  for (const [file, list] of by) { console.log(`✗ ${clean(file)}`); for (const p of list) console.log(`    – ${clean(p.text)}`); }
  // GitHub показує ці рядки просто біля файла в Pull request
  if (process.env.GITHUB_ACTIONS) { const enc = s => clean(s).replaceAll('%', '%25'), prop = s => enc(s).replaceAll(':', '%3A').replaceAll(',', '%2C'); for (const p of problems) console.log(`::error file=${prop(p.file)}::${enc(p.text)}`); }
  console.log(problems.length ? `\nТреба виправити: ${problems.length}. Зміни файл у своїй копії, і перевірка запуститься знову. Зразок – community/zrazok.json` : `\nУсе гаразд. Містечок: ${good.length}`); process.exitCode = problems.length ? 1 : 0;
}
