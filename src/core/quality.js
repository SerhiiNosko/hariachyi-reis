// Рівні якості. Модулі беруть числа звідси й не вигадують власних.
export const QUALITY = {
  low:    { id: 'low',    pixelRatio: 1,   shadows: false, shadowMap: 0,    viewDist: 700,  trees: 1500,  traffic: 7,  antialias: false },
  medium: { id: 'medium', pixelRatio: 1.25, shadows: true, shadowMap: 1024, viewDist: 1200, trees: 5000,  traffic: 16, antialias: true },
  high:   { id: 'high',   pixelRatio: 2,   shadows: true,  shadowMap: 2048, viewDist: 2000, trees: 12000, traffic: 28, antialias: true }
};
/** Рівень за назвою відеокарти. Невідома карта → medium, далі підлаштовує render.adapt() */
export function guessQuality(gpu = '', memGb = 8) {
  const g = gpu.toLowerCase();
  if (/swiftshader|llvmpipe|software|basic render/.test(g)) return 'low';
  if (/apple m\d+ (pro|max|ultra)|rtx|radeon rx (6[6-9]|7|9)|arc\(?.{0,5} [ab]7/.test(g)) return 'high';
  if (/apple m\d|gtx 1[06]|radeon rx|arc/.test(g)) return 'medium';
  if (/intel|uhd|iris|mali|adreno|vega|radeon\(tm\) graphics|geforce (mx|gt )/.test(g) || memGb <= 4) return 'low';
  return 'medium';
}
/** Назва відеокарти з браузера; порожній рядок, якщо браузер її приховує */
export function gpuName() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2'); if (!gl) return 'software';
    const ext = gl.getExtension('WEBGL_debug_renderer_info'), n = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext(); return n;
  } catch { return ''; }
}
/** Час кадру, мс: процесор разом із відеокартою. Беремо найшвидшу чверть замірів, щоб сторонні програми не псували оцінку */
export function frameCost(draw, gl, n = 12, now = () => performance.now()) {
  const px = new Uint8Array(4), t = [];
  for (let i = 0; i < n; i++) { const a = now(); draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (i > 1) t.push(now() - a); }   // readPixels чекає на відеокарту
  return t.sort((a, b) => a - b)[Math.floor(t.length / 4)];
}
const ORDER = ['low', 'medium', 'high'], UP = { low: 4, medium: 4.5 }, DOWN = { medium: 20, high: 22 };
/** Рівень за заміром: сильному комп'ютеру – кращий, слабкому – простіший; null – лишити. was – рівні, які вже пробували */
export function nextLevel(id, ms, was = []) {
  const i = ORDER.indexOf(id), to = ms > (DOWN[id] ?? Infinity) ? ORDER[i - 1] : ms < (UP[id] ?? 0) ? ORDER[i + 1] : null;
  return to && !was.includes(to) ? to : null;
}
export const lowerLevel = id => ORDER[Math.max(0, ORDER.indexOf(id) - 1)];
export const pickQuality = (id) => QUALITY[id] ?? QUALITY.medium;
