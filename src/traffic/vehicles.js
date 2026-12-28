// Моделі машин потоку: buildVehicle(kind, detail) → геометрії однієї машини. Форми – у models/, матеріали й рівні деталізації – models/materials.js і models/fleet.js.
// detail: 'near' (лише high, зблизька), 'hi' (medium і high здалеку), 'lo' (low). Нуль – земля під серединою машини, вперед −Z.
import { buildCar, carShadow, CARS, wheelsOf } from './models/car.js';
import { buildVan, vanShadow, vanWheels } from './models/van.js';
import { buildBus, buildTruck, busShadow, busWheels, truckShadow, truckWheels } from './models/heavy.js';
import { buildPolice, policeShadow, policeWheels } from './models/police.js';
import { buildTractor, tractorShadow, tractorWheels } from './models/tractor.js';
import { buildCombine, combineShadow, combineWheels, buildOldCar, oldCarShadow, oldCarWheels, buildSteelWheel } from './models/slow.js';
import { buildWheel as commonWheel } from './models/parts.js';

/** Габарити [довжина, ширина без дзеркал, висота], м. Від них залежать зіткнення в sim.js – не змінювати */
export const SIZE = { car: [4.4, 1.8, 1.45], car2: [4.2, 1.8, 1.52], van: [6, 2, 2.6], bus: [12, 2.5, 3.2], truck: [13, 2.5, 3.7], tractor: [10.4, 2.5, 3], combine: [8.2, 3, 3.9], old: [4.1, 1.62, 1.44], police: [4.4, 1.8, 1.57] };
export const VEHICLES = Object.keys(SIZE);
/** Ліміт трикутників на машину разом із колесами */
export const BUDGET = { near: 14000, hi: 4000, lo: 400 };

const KIT = { car: { build: buildCar, shadow: carShadow, wheels: wheelsOf(CARS.car) }, car2: { build: buildCar, shadow: carShadow, wheels: wheelsOf(CARS.car2) }, van: { build: buildVan, shadow: vanShadow, wheels: vanWheels },
  bus: { build: buildBus, shadow: busShadow, wheels: busWheels }, truck: { build: buildTruck, shadow: truckShadow, wheels: truckWheels }, tractor: { build: buildTractor, shadow: tractorShadow, wheels: tractorWheels },
  combine: { build: buildCombine, shadow: combineShadow, wheels: combineWheels }, old: { build: buildOldCar, shadow: oldCarShadow, wheels: oldCarWheels }, police: { build: buildPolice, shadow: policeShadow, wheels: policeWheels } };
/** Усі колеса одного типу – та сама геометрія в масштабі: по одній на 'car', 'heavy', 'farm' (тракторне) і 'steel' (старий седан) */
export const WHEEL_R = { car: 0.318, heavy: 0.5, farm: 0.85, steel: 0.295 };
/** Де стоять колеса: { x, y, z – центр, m – бік (1 – праворуч), front – керовані, steer – частка повороту керма (у комбайна керована задня вісь: −1), r – радіус, type: 'car' | 'heavy' | 'farm' | 'steel' } */
export const wheelsFor = kind => KIT[kind].wheels;
/**
 * paint – лак (атрибути color: затінення, surf: відстань до зазору й пил), rest – усе інше (color, lamp, rm: шорсткість і металевість, uv),
 * glass – скло (color із прозорістю) або null, tris – трикутники без коліс.
 */
export function buildVehicle(kind, detail = 'hi') { const s = KIT[kind].build(kind, detail); if (detail !== 'lo') s.seal(); return { paint: s.geometry('paint'), rest: s.geometry('rest'), glass: s.geometry('glass'), tris: s.tris }; }
/** Замкнений силует для карти тіней (лише position, normal) */
export function buildShadow(kind) { const g = KIT[kind].shadow(kind); for (const k of ['color', 'lamp', 'surf']) g.deleteAttribute(k); return g; }
export const buildWheel = (type, detail, o) => (type === 'steel' ? buildSteelWheel(detail) : commonWheel(type, detail, o));
