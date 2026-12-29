// Збереження в браузері. Пошкоджене або чуже збереження не ламає гру.
import { MAP } from './mapver.js';
const KEY = 'haul.save.v1';
export const newSave = () => ({ v: 1, map: MAP, money: 12000, done: [], results: [], past: [], quality: null, trip: null, region: 'east', lang: 'uk', time: 9.5, coached: false, volume: 1, muted: false, steer: 1, upgrades: { engine: 0, brakes: 0, lashing: 0 }, best: {}, seen: [], courses: {}, asked: [], grow: null, story: null, radio: true, notes: [], facts: true, films: null, stats: { km: 0, trips: 0 }, clean: { m: 0, best: 0, trips: 0 } });
export function loadSave(store = globalThis.localStorage) {
  try { const s = JSON.parse(store.getItem(KEY)); return s?.v === 1 ? { ...newSave(), ...s, map: s.map ?? 1 } : newSave(); } catch { return newSave(); }
}
export function writeSave(s, store = globalThis.localStorage) { try { store.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; } }
