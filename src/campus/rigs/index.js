// Реєстр стендів: вид досліду → будівник. Стенд: { group, cam:{wide, close}, preview(v), start(q, onTick, done), update(dt), busy, reset, dispose, screen?(ctx, W, H, u, v) – своя картинка на моніторі, live? – показувати її ще до випробування, monitor? – [[x, y, z], поворот] монітора }. Під час досліду стенд може міняти cam.close: камера йде за ним
import { createDieRig } from './die.js';
import { createRollFormingRig } from './rollforming.js';
import { createRollingRig } from './rolling.js';
import { createCoolingRig } from './cooling.js';
import { createTemperingRig } from './tempering.js';
export const RIGS = { dieforging: createDieRig, rollforming: createRollFormingRig, rolling: createRollingRig, cooling: createCoolingRig, tempering: createTemperingRig };
export { createMonitor } from './frame.js';
