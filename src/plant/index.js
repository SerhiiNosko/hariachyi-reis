// Цехи: контракт plant (docs/ARCHITECTURE.md). Який цех відкрити, вирішує маршрут замовлення; гра бачить один об'єкт plant.
import { createForge } from './forge.js';
import { createProfileShop } from './shops/profile/index.js';
import { createLineShop } from './shops/line/index.js';
import { createRollShop } from './shops/roll/index.js';
export { NOTES, noteOf, noteScheme } from './notes.js';

/** Новий цех = новий рядок: операція в job.ops → хто його будує */
const SHOPS = { profile: createProfileShop, line: createLineShop, roll: createRollShop };
export const shopOf = job => (job?.ops ?? []).find(op => SHOPS[op]) ?? 'forge';

export function createPlant(opts) {
  const forge = createForge(opts); let cur = forge, id = 'forge', other = null, otherId = null;
  /** Кузня живе завжди, з інших цехів у пам'яті – лише останній */
  function pick(job, shop) {
    const k = !job && SHOPS[shop] ? shop : shopOf(job); if (k === id) return cur; id = k; if (k === 'forge') return forge;
    if (otherId !== k) { other?.dispose(); other = SHOPS[k](opts); otherId = k; } return other;
  }
  return {
    get scene() { return cur.scene; }, get camera() { return cur.camera; }, get debug() { return cur.debug; }, get shop() { return id; },
    /** onStep(state) – після кожної прийнятої операції, повернення до попередньої та виходу посеред роботи; state – простий об'єкт під JSON.
     *  resume: state – продовжити з нього (чужий чи застарілий стан не береться); resume: null – почати спочатку; без resume цех пам'ятає роботу, лише поки відкрита сторінка */
    /*  shop: 'line' разом зі study: true – заняття з кафедри: зала без замовлення, без оплати й без plant:done */
    enter(o) { cur = pick(o.job, o.shop); cur.enter(o); }, leave() { cur.leave(); },
    /** notes: true|false і seen: [id…] – також у enter(); показане приходить подією bus 'note:seen' { id } */
    setNotes(v) { cur.setNotes?.(v); }, update(dt, input) { cur.update(dt, input); },
    dispose() { forge.dispose(); other?.dispose(); }
  };
}
