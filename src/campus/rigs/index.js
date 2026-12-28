// Реєстр стендів: вид досліду → будівник. Стенд: { group, cam:{wide, close}, preview(v), start(q, onTick, done), update(dt), busy, reset, dispose, screen?(ctx, W, H, u, v) – своя картинка на моніторі }
import { createDieRig } from './die.js';
import { createRollFormingRig } from './rollforming.js';
export const RIGS = { dieforging: createDieRig, rollforming: createRollFormingRig };
export { createMonitor } from './frame.js';
