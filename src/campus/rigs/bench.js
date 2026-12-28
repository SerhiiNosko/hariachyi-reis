// Лабораторний стіл для дослідів на приладах: металева рама, шухляди, сталева стільниця. Спільний для стендів cooling і tempering.
import { box } from '../kit.js';
export const BENCH = 0.86;
export function addBench(b, w, d) {
  const BL = 0x5c7480, LT = 0x6d8591, DK = 0x2c3436; b.add(box(w, 0.045, d, 0.008, 2), 'steel', 0x8f979b, [0, BENCH - 0.0225, 0]); b.add(box(w - 0.05, 0.15, d - 0.06, 0.01), 'enamel', LT, [0, BENCH - 0.12, 0]);
  for (const s of [-1, 1]) { b.add(box(w / 2 - 0.05, 0.12, 0.012, 0.004), 'enamel', BL, [s * (w / 4 - 0.01), BENCH - 0.12, d / 2 - 0.026]); b.add(box(0.11, 0.012, 0.02, 0.004), 'steel', 0xaab0b3, [s * (w / 4 - 0.01), BENCH - 0.1, d / 2 - 0.012]); for (const z of [-1, 1]) { b.add(box(0.05, BENCH - 0.04, 0.05, 0.006), 'enamel', BL, [s * (w / 2 - 0.05), (BENCH - 0.04) / 2, z * (d / 2 - 0.05)]); b.add(box(0.07, 0.02, 0.07, 0.004), 'enamel', DK, [s * (w / 2 - 0.05), 0.01, z * (d / 2 - 0.05)]); } }
  b.add(box(w - 0.14, 0.025, d - 0.14, 0.004), 'enamel', LT, [0, 0.24, 0]);
}
