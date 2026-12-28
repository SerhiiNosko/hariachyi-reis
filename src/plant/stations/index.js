// Реєстр станцій. Нова станція = новий рядок: op (ключ у job.ops), місце в цеху, create(ctx, place).
// create повертає { group, stand, collider, cam, open(), close(), busy(), update(dt, t, input), dispose() } – див. base.js.
import { createFurnace } from './furnace.js';
import { createHammer } from './hammer.js';
import { createDiePress } from './diepress.js';
import { createQuench } from './quench.js';
import { createTemper } from './temper.js';
import { createInspect } from './inspect.js';

export const STATIONS = [
  { op: 'heat', create: createFurnace, side: -1, z: 6.6 },
  { op: 'hammer', create: createHammer, side: 1, z: 7.2 },
  { op: 'die', create: createDiePress, side: -1, z: 2.6 },
  { op: 'quench', create: createQuench, side: 1, z: 3.2 },
  { op: 'temper', create: createTemper, side: -1, z: -1.2 },
  { op: 'inspect', create: createInspect, side: 1, z: -1.3 }
];
