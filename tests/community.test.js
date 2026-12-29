// Містечка студентів (src/world/community.js, dev/community/check.mjs): зразок справний, хибний не заважає решті, поради зрозумілі, тексти – не HTML.
import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { LIMIT, MARKS, PLACES, latin, readAll, readTown, toVillage, withTowns } from '../src/world/community.js';
import { REGIONS, createLayout } from '../src/world/layout.js';
import { buildRegion, check, checkOnMap } from '../dev/community/check.mjs';

const mark = (kind, s, side = 'right') => ({ kind, [s < 0 ? 'before' : 'after']: Math.abs(s), side, ...(kind === 'shops' && { list: [{ look: 'mint', sign: 'АПТЕКА' }] }), ...(kind === 'stalls' && { list: [{ goods: 'pots', sign: 'ГЛЕЧИКИ' }] }) });
const town = (o = {}) => ({ name: { uk: 'Пробне' }, place: 1, marks: [mark('khata', 0)], source: 'вигадане', ...o }), read = o => readTown(typeof o === 'string' ? o : JSON.stringify(o));
/** Рівно одна порада, і вона про те, про що треба */
const says = (o, re) => { const r = read(o); assert.equal(r.town, null); assert.equal(r.errors.length, 1, r.errors.join(' | ')); assert.match(r.errors[0], re); };

// решту файлів community/ перевіряє dev/community/check.mjs у Pull request: хибний файл гра пропускає, тож викладати її він не заважає
const SAMPLE = new URL('../community/zrazok.json', import.meta.url);
test('зразок справний і стає на карту', () => {
  const { towns, problems } = readAll({ 'community/zrazkove/town.json': readFileSync(SAMPLE, 'utf8') }), map = checkOnMap(towns); assert.deepEqual([...problems, ...map.problems], []); assert.equal(map.good.length, 1); assert.ok(map.good[0].homes > 8);
});
test('справний файл: одна українська назва – решту гра пише сама', () => {
  const { town: t, errors } = read(town()); assert.deepEqual(errors, []); assert.deepEqual(t.name, { uk: 'Пробне', en: 'Probne', de: 'Probne' });
  for (const [uk, en] of [['Згурівка', 'Zghurivka'], ["Кам'яні Потоки", 'Kamiani Potoky'], ['Їжаків', 'Yizhakiv'], ['Щасливе', 'Shchaslyve']]) assert.equal(latin(uk), en);
});
test('хибний JSON: порада називає рядок', () => {
  says('{ "name": { "uk": "Пробне" },\n "place": 1,\n "marks": [], }', /рядку 3 зайва кома/); says('{ "place": 1\n "marks": [] }', /кінці рядка 1 бракує коми/); says('{ "place": ', /Перевір|Помилка/); says('', /не читається/); says('[]', /починатися з \{/);
});
test('назва: порожня, чужа розкладка, задовга, цифри', () => {
  for (const name of [undefined, {}, { uk: '' }, { uk: '   ' }, { en: 'Probne' }, 'Пробне']) says(town({ name }), /Немає української назви/);
  says(town({ name: { uk: 'Вишнiвка' } }), /латинські літери/); says(town({ name: { uk: 'Підзамче 2' } }), /має бути українською/); says(town({ name: { uk: 'Ёлкино' } }), /має бути українською/); says(town({ name: { uk: 'Дужедовгоназванівська' } }), /"uk" задовга.*до 20 знаків, а є 21/); says(town({ name: { uk: 'Щащущощищющєщі' } }), /Латиницею назва виходить задовга/); says(town({ name: { uk: 'Пробне', en: 'Пробне' } }), /латиницею/);
});
test('HTML і код: у гру не потрапляють ні з якого поля', () => {
  const evil = '<img src=x onerror=alert(1)>', shops = t => mark('shops', 0).list.map(q => ({ ...q, ...t }));
  for (const o of [{ name: { uk: evil } }, { name: { uk: 'Пробне', en: evil } }, { source: '</script><script>1</script>' }, { marks: [{ ...mark('shops', 0), list: shops({ sign: evil }) }] }, { marks: [{ ...mark('khata', 0), side: evil }] }, { place: evil }]) says(town(o), /знаки < або >/);
  // те саме через \u003c: JSON розгортає його вже після перевірки тексту
  for (const o of [{ name: { uk: evil } }, { name: { uk: 'Пробне', en: evil } }, { marks: [{ ...mark('shops', 0), list: shops({ sign: evil }) }] }]) { const r = readTown(JSON.stringify(town(o)).replaceAll('<', '\\u003c').replaceAll('>', '\\u003e')); assert.equal(r.town, null); assert.ok(r.errors.length); }
  const t = read(town({ marks: [mark('shops', -60), mark('stalls', 40, 'left')] })).town; for (const s of [...Object.values(t.name), ...t.marks.flatMap(m => m.list.map(q => q.sign))]) assert.doesNotMatch(s, /[<>&"]/);
  assert.equal('source' in t, false, 'джерело читає людина, у гру воно не йде'); says('{ "__proto__": { "x": 1 }, ' + JSON.stringify(town()).slice(1), /невідоме поле/); for (const kind of ['constructor', '__proto__', 'nema']) says(town({ marks: [{ kind, after: 1, side: 'left' }] }), /"kind" має бути/);
});
test('межі: кількість прикмет і вивісок, розмір файла, край містечка', () => {
  says(town({ marks: Array.from({ length: 6 }, (_, i) => mark('bell', i * 20)) }), /Забагато прикмет: 6, можна до 5/); says(town({ marks: [] }), /Немає прикмет/); says(town({ marks: [{ ...mark('shops', 0), list: Array(5).fill({ look: 'mint' }) }] }), /від 1 до 4/);
  says(town({ marks: [mark('khata', 145)] }), /за край містечка.*138 м/); says(town({ source: 'я'.repeat(LIMIT.bytes) }), /завеликий/); says(town({ place: 9 }), /номер вільного місця/); says(town({ place: '1' }), /без лапок/);
  says(town({ marks: [{ kind: 'khata', side: 'left' }] }), /"before": 70/); says(town({ marks: [{ kind: 'khata', before: 5, after: 5, side: 'left' }] }), /"before": 70/); says(town({ marks: [{ kind: 'khata', before: '70', side: 'left' }] }), /"before": 70/); says(town({ marks: [{ kind: 'khata', after: 5, side: 'праворуч' }] }), /"right" \(праворуч\)/); says(town({ mark: 1 }), /невідоме поле «mark»/);
  for (const sign of ['АТБ-1', 'хліб', 'BREAD', 'ДУЖЕДОВГАВИВІСКА', 7]) says(town({ marks: [{ ...mark('shops', 0), list: [{ look: 'mint', sign }] }] }), /вивіска .* не підходить/);
});
test('сусіди: дві прикмети на одному боці не налазять, на різних – можна; на одному місці одне містечко', () => {
  says(town({ marks: [mark('khata', 0), mark('station', 20)] }), /налазить на прикмету 1 \(розписана хата\).*33 м, а є 20/); assert.ok(read(town({ marks: [mark('khata', 0), mark('station', 20, 'left')] })).town);
  const f = o => JSON.stringify(town(o)), two = readAll({ a: f(), b: f({ name: { uk: 'Друге' } }), z: f({ name: { uk: 'Третє' }, place: 2 }) }); assert.deepEqual(two.towns.map(t => t.file), ['a', 'z']); assert.deepEqual(two.problems.map(p => p.file), ['b']); assert.match(two.problems[0].text, /На місці № 1 два містечка: «Пробне» \(a\) і «Друге»\. .*вільне № 3\./);
  const { towns, problems } = readAll({ a: f(), c: f({ place: 3 }), d: f({ name: { uk: 'Валки' }, place: 2 }) }, ['Валки']); assert.deepEqual(towns.map(t => t.file), ['a']); assert.deepEqual(problems.map(p => p.file), ['c', 'd']); for (const p of problems) assert.match(p.text, /вже є/);
});
test('гра: хибний файл пропущено з поясненням, решта стоїть, карта ціла', () => {
  const map = { id: 'kremenchuk', ...REGIONS.kremenchuk }, n = map.villages.length, log = [], warn = t => log.push(t), files = { 'community/a/town.json': '{ зламано', 'community/b/town.json': JSON.stringify(town()) }, got = withTowns(map, files, warn);
  assert.equal(got.villages.length, n + 1); assert.equal(got.villages.at(-1).guest, 'community/b/town.json'); assert.equal(map.villages.length, n); assert.equal(log.length, 1); assert.match(log[0], /community\/a\/town.json: Файл не читається/);
  assert.equal(withTowns(map, {}, warn), map); assert.equal(withTowns(REGIONS.east, files, () => {}).villages, REGIONS.east.villages, 'місце іншої карти'); assert.equal(withTowns({ id: 'kremenchuk', villages: [] }, files, warn).villages.length, 0, 'несподівана карта – теж не аварія'); assert.match(log.at(-1), /пропущено/);
});
test('вільні місця: будь-яка прикмета стає де завгодно з обох боків, точка – там, де сказано', () => {
  for (const place of Object.keys(PLACES).map(Number)) {
    const { region, half } = PLACES[place], map = REGIONS[region], { roads } = createLayout(region), mid = roads.nearestRing(...PLACES[place].near, 60); assert.ok(mid.dist < 3, `№ ${place}: ${mid.dist.toFixed(1)} м до осі`); const s0 = mid.s;   // nearestRing щоразу повертає той самий об'єкт
    const marks = Object.keys(MARKS).flatMap(kind => [-1, 0, 1].flatMap(k => ['left', 'right'].map(side => ({ kind, s: k * (half - 24), side, list: mark(kind, 0).list })))), v = marks.map(m => toVillage(map, { file: 'x', name: { uk: 'Пробне', en: 'P', de: 'P' }, place, marks: [m] }));
    for (const [i, { marks: [q] }] of v.entries()) { const d = roads.wrapD(roads.nearestRing(...q.near, 60).s, s0); assert.ok(Math.abs(d - marks[i].s) < 4, `№ ${place} ${q.kind}: ${d.toFixed(1)} замість ${marks[i].s}`); assert.equal(Math.sign(q.lat), marks[i].side === 'right' ? 1 : -1); }
    const { towns, homes } = buildRegion(region, v.map(q => ({ ...q, guest: undefined }))); assert.equal(towns.filter(t => t.town.uk === 'Пробне').length, marks.length); assert.ok(homes.length > 8);
  }
});
test('прикмета на дорозі: перевірка називає її й радить посунути', () => {
  const was = PLACES[1]; try { PLACES[1] = { ...was, near: [2300, -1660] }; const { problems, good } = checkOnMap(readAll({ 'community/a/town.json': JSON.stringify(town({ marks: [mark('khata', 0), mark('shops', 0, 'left')] })) }).towns); assert.equal(good.length, 0); assert.ok(problems.length); for (const p of problems) assert.match(p.text, /^Прикмета \d \(.+\) стоїть на дорозі\. Посунь/); } finally { PLACES[1] = was; }
});
test('тека: зайві файли, не та назва, порожня тека', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mistechka-')), put = (p, t) => { mkdirSync(join(dir, p, '..'), { recursive: true }); writeFileSync(join(dir, p), t); };
  try {
    put('README.md', ''); put('town.json', '{}'); put('Моє/town.json', JSON.stringify(town())); put('dva/town.json', JSON.stringify(town({ name: { uk: 'Друге' }, place: 3 }))); put('dva/code.js', ''); put('try/Town.json.txt', ''); const { problems, good } = check(dir), of = f => problems.filter(p => p.file === f).map(p => p.text).join();
    assert.match(of('community/town.json'), /лежить не там/); assert.match(of('community/Моє'), /латинськими/); assert.match(of('community/dva/code.js'), /Зайвий файл/); assert.match(of('community/try'), /немає файла town\.json/); assert.equal(good.length, 2); assert.deepEqual(check(join(dir, 'nema')), { problems: [], good: [] });
  } finally { rmSync(dir, { recursive: true }); }
});
const patched = readFileSync(new URL('../src/world/towns.js', import.meta.url), 'utf8').includes('v.guest');
test('гра: прикмета на дорозі не зупиняє світ', { skip: !patched && 'у towns.js ще немає рядка про v.guest' }, () => {
  const v = { near: [2300, -1660], half: 100, name: { uk: 'Пробне', en: 'P', de: 'P' }, guest: 'x', marks: [{ kind: 'khata', near: [2300, -1660], lat: 6 }] }, say = console.warn, log = []; console.warn = t => log.push(t);
  try { const { towns } = buildRegion('kremenchuk', [v]); assert.equal(towns.filter(t => t.town.uk === 'Пробне').length, 0); assert.match(log.join(), /прикмету «khata» пропущено/); assert.throws(() => buildRegion('kremenchuk', [{ ...v, guest: undefined }]), /дорогу/); } finally { console.warn = say; }
});
