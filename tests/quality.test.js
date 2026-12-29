// Рівень графіки: спершу за назвою відеокарти, далі за справжнім часом кадру
import test from 'node:test'; import assert from 'node:assert/strict'; import { guessQuality, nextLevel, lowerLevel, frameCost, gpuInfo, createScaler, floorOf, startOf } from '../src/core/quality.js';
test('сильний комп’ютер доходить до найкращої графіки, слабкий – до простої', () => {
  const settle = (id, cost) => { const was = []; for (let i = 0; i < 6; i++) { const to = nextLevel(id, cost[id], was); was.push(id); if (!to) return [id, i]; id = to; } return ['коло', 6]; };
  assert.deepEqual(settle('low', { low: 2, medium: 3, high: 8 }), ['high', 2]); assert.deepEqual(settle('medium', { low: 12, medium: 28, high: 90 }), ['low', 1]);
  assert.deepEqual(settle('medium', { low: 6, medium: 11, high: 30 }), ['medium', 0]); assert.deepEqual(settle('medium', { low: 2, medium: 4, high: 40 }), ['high', 1].map((x, i) => i ? 1 : 'high'));
});
test('без назви відеокарти – середній рівень, програмний рендер – низький', () => { assert.equal(guessQuality(''), 'medium'); assert.equal(guessQuality('Google SwiftShader'), 'low'); assert.equal(guessQuality('Intel(R) UHD Graphics 620'), 'low'); assert.equal(lowerLevel('high'), 'medium'); assert.equal(lowerLevel('low'), 'low'); });
test('замір бере найшвидшу пачку кадрів: затримка від іншої програми не псує оцінку, а слабка карта не тримає гравця на заставці', () => {
  const run = (cost, jam = () => 0) => { let clock = 0, owed = 0, k = 0; const gl = { readPixels() { clock += owed + jam(k++); owed = 0; } }; return [frameCost(() => { owed += cost; }, gl, { now: () => clock }), clock]; };
  assert.equal(run(5)[0], 5); assert.equal(run(5, k => k === 1 || k === 2 ? 60 : 0)[0], 5);
  const [ms, all] = run(80); assert.equal(ms, 80); assert.ok(all < 1700, `слабка карта чекала ${all} мс`);
});
test('назва відеокарти – людська, вбудовану й програмний рендер гра впізнає', () => {
  const is = (raw, name, weak) => assert.deepEqual(gpuInfo(raw), { name, weak }, raw);
  is('ANGLE (Intel, Intel(R) UHD Graphics 750 (0x00004C8A) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'Intel UHD Graphics 750', 'built');
  is('ANGLE (Intel, Intel(R) Iris(R) Xe Graphics (0x00009A49) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'Intel Iris Xe Graphics', 'built');
  is('ANGLE (AMD, AMD Radeon(TM) Graphics (0x00001638) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'AMD Radeon Graphics', 'built');
  is('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x00002503) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'NVIDIA GeForce RTX 3060', '');
  is('ANGLE (AMD, AMD Radeon RX 6600 (0x000073FF) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'AMD Radeon RX 6600', '');
  is('ANGLE (Intel, Intel(R) Arc(TM) A770 Graphics (0x000056A0) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'Intel Arc A770 Graphics', '');
  is('ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Pro, Unspecified Version)', 'Apple M5 Pro', ''); is('Apple GPU', 'Apple GPU', ''); is('', '', '');
  assert.equal(gpuInfo('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)').weak, 'soft'); assert.equal(gpuInfo('ANGLE (Microsoft, Microsoft Basic Render Driver (0x0000008C) Direct3D11 vs_5_0 ps_5_0, D3D11)').weak, 'soft');
});
test('роздільність не стрибає: рівень, де було важко, вдруге пробує не раніше ніж за 3 хв', () => {
  const run = (cost, sec, max = 1) => { const s = createScaler(max); let n = 0, t = 0; while (t < sec) { const dt = Math.max(1 / 60, cost(s.pr, t)); n += s.step(dt); t += dt; } return { n, pr: s.pr, hard: s.hard }; };
  const a = run(pr => 0.024 * pr * pr, 170); assert.ok(a.n <= 2, `змін ${a.n}`); assert.ok(a.pr < 1);
  const b = run((pr, t) => t < 30 ? 0.03 : 0.005, 400); assert.equal(b.pr, 1, 'важке місце минуло – чіткість вертається');
  assert.equal(run(() => 0.01, 60, 2).n, 0); const c = run(() => 1 / 30, 40); assert.ok(c.pr === 0.7 && c.hard > 6, 'рівні 30 кадрів на 60-герцовому екрані – теж важко');
});
test('великий монітор: слабка карта малює близько мільйона точок, а не сім десятих ширини', () => {
  for (const [w, h] of [[1920, 1080], [2560, 1440], [3840, 2160]]) {
    const a = w * h, s = createScaler(1, () => floorOf(a), startOf(a)), px = () => a * s.pr ** 2; assert.ok(px() < 1.5e6, `${w}: старт ${px()}`);
    for (let i = 0; i < 900; i++) s.step(1 / 25); assert.ok(px() < 1.05e6, `${w}: ${px()}`); assert.ok(s.hard > 6); for (let t = 0; t < 900; t += 1 / 60) s.step(1 / 60); assert.equal(s.pr, 1, 'є запас – повна чіткість');
  }
  assert.equal(floorOf(1280 * 720), 0.7); assert.equal(createScaler(1, () => floorOf(4e5), startOf(4e5)).pr, 1, 'мале вікно одразу чітке');
});
