// Рівень графіки: спершу за назвою відеокарти, далі за справжнім часом кадру
import test from 'node:test'; import assert from 'node:assert/strict'; import { guessQuality, nextLevel, lowerLevel, frameCost } from '../src/core/quality.js';
test('сильний комп’ютер доходить до найкращої графіки, слабкий – до простої', () => {
  const settle = (id, cost) => { const was = []; for (let i = 0; i < 6; i++) { const to = nextLevel(id, cost[id], was); was.push(id); if (!to) return [id, i]; id = to; } return ['коло', 6]; };
  assert.deepEqual(settle('low', { low: 2, medium: 3, high: 8 }), ['high', 2]); assert.deepEqual(settle('medium', { low: 12, medium: 28, high: 90 }), ['low', 1]);
  assert.deepEqual(settle('medium', { low: 6, medium: 11, high: 30 }), ['medium', 0]); assert.deepEqual(settle('medium', { low: 2, medium: 4, high: 40 }), ['high', 1].map((x, i) => i ? 1 : 'high'));
});
test('без назви відеокарти – середній рівень, програмний рендер – низький', () => { assert.equal(guessQuality(''), 'medium'); assert.equal(guessQuality('Google SwiftShader'), 'low'); assert.equal(guessQuality('Intel(R) UHD Graphics 620'), 'low'); assert.equal(lowerLevel('high'), 'medium'); assert.equal(lowerLevel('low'), 'low'); });
test('замір бере найшвидшу чверть: одна затримка від іншої програми не псує оцінку', () => {
  let clock = 0, i = 0; const cost = [90, 60, 5, 5, 5, 48, 5, 30, 5, 5, 5, 5], gl = { readPixels() { clock += cost[i++]; } }; assert.equal(frameCost(() => {}, gl, 12, () => clock), 5);
});
