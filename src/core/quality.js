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
/** Назва відеокарти для гравця й чи вона слабка: 'soft' – браузер малює без відеокарти, 'built' – вбудована в процесор, '' – решта */
export function gpuInfo(raw = '') {
  const name = raw.replace(/, or similar$/, '').replace(/^ANGLE \([^,]*, (.*?)(?:,[^,]*)?\)$/, '$1').replace(/ANGLE Metal Renderer: |Mesa |\((R|TM)\)|\(0x[0-9a-f]+\)|Direct3D.*$/gi, '').replace(/\s+/g, ' ').trim();
  const card = /arc\b.{0,5} [ab]\d/i.test(raw), weak = /swiftshader|llvmpipe|software|basic render/i.test(raw) ? 'soft' : !card && /intel.*(graphics|iris)|radeon(\(tm\)| )*(vega \d+ )?graphics/i.test(raw) ? 'built' : '';
  return { name, weak };
}
/**
 * Роздільність за часом кадру: важко – менша, є запас – більша. Щільність, на якій уже було важко, пробує знову не раніше ніж за 3 хв:
 * інакше картинка весь час то чіткішає, то мутнішає, і на кожній зміні кадр завмирає. hard – скільки секунд важко навіть на найменшій
 */
export function createScaler(max, floor = () => 0.7, start = max) {
  let pr = Math.min(max, start), slow = 0, fast = 0, hard = 0, bad = Infinity, calm = 0;
  return {
    get pr() { return pr; }, get hard() { return hard; },
    /** true – щільність змінилась */
    step(dt) {
      const min = Math.min(max, floor()); calm += dt; if (dt > 1 / 45) { slow += dt; fast = 0; } else { fast += dt; slow = Math.max(0, slow - dt); }
      hard = dt > 1 / 36 && pr <= min + 0.01 ? hard + dt : Math.max(0, hard - dt);   // 1/36, а не 1/28: екран на 60 Гц зі слабкою картою тримає рівно 30 кадрів
      if (slow > 2 && pr > min) { bad = pr; calm = 0; pr = Math.max(min, pr * 0.85); slow = 0; return true; }
      const up = Math.min(max, pr * 1.1); if (fast > 12 && pr < max && (up < bad - 1e-6 || calm > 180)) { pr = up; fast = 0; return true; }
      return false;
    }
  };
}
/** Найменша щільність: близько мільйона точок на весь екран. Частка ширини не годиться – на моніторі 4K і 0,7 це чотири мільйони */
export const floorOf = area => Math.max(0.35, Math.min(0.7, Math.sqrt(1e6 / Math.max(1, area))));
/** Щільність, з якої починає вбудована карта: спершу плавно, а чіткіше – коли є запас */
export const startOf = area => Math.sqrt(1.4e6 / Math.max(1, area));
/**
 * Час кадру, мс: процесор разом із відеокартою. Кадри йдуть пачками: якщо чекати на відеокарту після кожного, вона в паузах знижує частоту,
 * і час виходить удвічі більшим за справжній. Беремо найшвидшу пачку, щоб сторонні програми не псували оцінку; на слабкій карті пачок менше
 */
export function frameCost(draw, gl, { batch = 8, times = 4, budget = 900, now = () => performance.now() } = {}) {
  const px = new Uint8Array(4), wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px), t0 = now(); let best = Infinity;   // readPixels чекає на відеокарту
  draw(); draw(); wait();
  for (let i = 0; i < times && (i === 0 || now() - t0 < budget); i++) { const a = now(); let n = 0; do { draw(); n++; } while (n < batch && now() - t0 < budget * 1.5); wait(); best = Math.min(best, (now() - a) / n); }
  return best;
}
const ORDER = ['low', 'medium', 'high'], UP = { low: 4, medium: 4.5 }, DOWN = { medium: 20, high: 22 };
/** Рівень за заміром: сильному комп'ютеру – кращий, слабкому – простіший; null – лишити. was – рівні, які вже пробували */
export function nextLevel(id, ms, was = []) {
  const i = ORDER.indexOf(id), to = ms > (DOWN[id] ?? Infinity) ? ORDER[i - 1] : ms < (UP[id] ?? 0) ? ORDER[i + 1] : null;
  return to && !was.includes(to) ? to : null;
}
export const lowerLevel = id => ORDER[Math.max(0, ORDER.indexOf(id) - 1)];
export const pickQuality = (id) => QUALITY[id] ?? QUALITY.medium;
