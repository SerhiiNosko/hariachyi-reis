// Дані людей: кожен рівень розпаковується, кістки ті самі, що в цеховому worker.js, ваги повні, обсяг у межах бюджету.
import test from 'node:test'; import assert from 'node:assert/strict'; import { statSync, readFileSync } from 'node:fs';
import { decode, REST } from '../src/people/index.js'; import { PEOPLE } from '../src/people/data.js';
const LIMIT = { tech: [18000, 6500, 2600], driver: [6500, 3200, 1300], lab: [9000, 4000, 1600] };

test('кістки й спокійна поза збігаються з REST цехового worker.js', () => {
  const src = readFileSync(new URL('../src/plant/worker.js', import.meta.url), 'utf8'), rest = new Function(`return ${src.match(/export const REST = (\[\[[\s\S]*?\]\]);/)[1]}`)();
  assert.deepEqual(REST.slice(0, rest.length), rest); for (const k in PEOPLE) assert.deepEqual(PEOPLE[k].meta.bones, REST.map(r => r[0]));
});
for (const kind in PEOPLE) for (const level of [0, 1, 2]) test(`${kind}, рівень ${level}: сітка ціла, на зріст людини, ваги повні`, () => {
  const d = decode(PEOPLE[kind], level), n = d.position.length / 3; assert.ok(d.index.length / 3 <= LIMIT[kind][level], `${d.index.length / 3} трикутників`); assert.ok(d.index.every(i => i < n)); assert.ok(d.solid <= d.index.length && d.solid % 3 === 0);
  let lo = 9, hi = -9; for (let i = 0; i < n; i++) { lo = Math.min(lo, d.position[i * 3 + 1]); hi = Math.max(hi, d.position[i * 3 + 1]); let w = 0; for (let k = 0; k < 4; k++) { w += d.skinWeight[i * 4 + k]; assert.ok(d.skinIndex[i * 4 + k] < REST.length); } assert.equal(w, 255); const l = Math.hypot(d.normal[i * 4], d.normal[i * 4 + 1], d.normal[i * 4 + 2]); assert.ok(l > 120 && l < 130); }
  if (kind !== 'driver') assert.ok(lo > -0.01 && lo < 0.03, `низ ${lo}`); assert.ok(hi > 1.7 && hi < 1.95, `верх ${hi}`); assert.equal(!!d.color, level === 2);
});
test('обсяг даних – не більше 700 КБ на трьох головних людей', () => { assert.ok(statSync(new URL('../src/people/data.js', import.meta.url)).size <= 700 * 1024); });
