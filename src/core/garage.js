// Гараж: на що витрачати зароблене. Ефекти рівнів – UPGRADES у src/truck/config.js, тут лише ціни й тексти.
import { UPGRADES } from '../truck/config.js';
const X = (uk, en, de) => ({ uk, en, de }), pct = v => Math.round(v * 100);
export const PRICES = { lashing: [18000, 48000], brakes: [26000, 70000], engine: [38000, 105000] };
export const PARTS = {
  lashing: { title: X('Кріплення вантажу', 'Load securing', 'Ladungssicherung'), text: l => { const v = pct(1 - UPGRADES.lashing.stress[l]); return X(`Вантаж терпить на ${v} % менше в поворотах і під час гальмування`, `Cargo suffers ${v} % less in bends and under braking`, `Ladung leidet in Kurven und beim Bremsen ${v} % weniger`); } },
  brakes: { title: X('Гальма', 'Brakes', 'Bremsen'), text: l => { const v = pct(UPGRADES.brakes.force[l] - 1); return X(`Гальмівна сила +${v} %, спрацьовують швидше`, `Braking force +${v} %, quicker response`, `Bremskraft +${v} %, sprechen schneller an`); } },
  engine: { title: X('Двигун', 'Engine', 'Motor'), text: l => { const v = pct(UPGRADES.engine.torque[l] - 1); return X(`Крутний момент +${v} %: легше на підйомах і під час обгону`, `Torque +${v} %: easier climbs and overtaking`, `Drehmoment +${v} %: leichter bergauf und beim Überholen`); } }
};
/** Наступний рівень частини: { level, price, can } або null, якщо вже найвищий */
export function offer(save, id) { const l = save.upgrades?.[id] ?? 0, price = PRICES[id]?.[l]; return price == null ? null : { level: l + 1, price, can: save.money >= price }; }
/** Купити. Міняє save лише тоді, коли грошей вистачає; повертає true, якщо куплено */
export function buy(save, id) { const o = offer(save, id); if (!o?.can) return false; save.money -= o.price; save.upgrades = { ...save.upgrades, [id]: o.level }; return true; }
