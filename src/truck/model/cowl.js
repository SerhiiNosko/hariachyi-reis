// Передок під лобовим склом для камери «Над передком»: пофарбована панель із двома ребрами, гумова кромка, форсунки омивача.
// Видно лише в цьому режимі. Матеріали й сітка – ті самі, що в кабіни, тож бруд, сніг, дощ і вм'ятини лягають так само.
import { sectionAt } from './shape.js';
import { gridGeometry } from './dash.js';
import { COLORS } from './tractor.js';

const Y = 1.74, W = 1.235, BLACK = 0x0b0c0d;
/** Лінія низу скла: z на відстані x від середини */
export function sillZ(x) { const [w, f, , rf, bulge] = sectionAt(Y), q = Math.min(Math.abs(x), w), u = Math.max(0, q - (w - rf)) / rf; return f + rf * (1 - Math.sqrt(Math.max(0, 1 - u * u))) - bulge * (1 - (q / w) ** 2); }
const HALF = [0, 0.14, 0.28, 0.40, 0.50, 0.530, 0.545, 0.560, 0.575, 0.590, 0.62, 0.70, 0.80, 0.90, 1.0, 1.08, 1.14, 1.19, 1.22, W], XS = [...HALF.slice(1).reverse().map(x => -x), ...HALF];
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Середина панелі трохи вища за боки, до країв вона плавно спадає */
const rise = x => 0.018 * (1 - smooth(0.52, 0.59, Math.abs(x))) - 0.035 * (Math.abs(x) / W) ** 4;
/** Поверхня з рядків [зсув від лінії скла (назад – плюс), y], від заднього краю до переднього */
const sheet = prof => gridGeometry(prof.map(([d, y]) => XS.map(x => [x, y + rise(x), sillZ(x) + d])), () => 0xffffff);

export function buildCowl(kit) {
  kit.zone = 0.25;
  kit.add('paint', sheet([[0.62, 1.792], [0.45, 1.788], [0.30, 1.781], [0.16, 1.771], [0.05, 1.760], [-0.03, 1.748], [-0.075, 1.735], [-0.104, 1.715], [-0.120, 1.688], [-0.126, 1.655], [-0.118, 1.60]]), COLORS.body);
  kit.tube('plast', BLACK, XS.map(x => [x, 1.700 + rise(x), sillZ(x) - 0.119]), 0.0075, { n: 60, seg: 6, tension: 0.4 });
  for (const x of [-0.30, 0.30]) kit.rbox('plast', BLACK, 0.044, 0.016, 0.030, 0.007, x, 1.768 + rise(x), sillZ(x) + 0.075, { seg: 2 });
  kit.zone = 0;
}
