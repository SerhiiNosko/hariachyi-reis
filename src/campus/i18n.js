// Єдине місце, де кафедра бере поточну мову (ядро гри).
export { L, getLang } from '../core/i18n.js';
export const tri = (uk, en, de) => ({ uk, en, de });
export const fill = (o, vars = {}) => Object.fromEntries(Object.entries(o).map(([l, s]) => [l, String(s).replace(/\{(\w+)\}/g, (_, k) => { const v = vars[k]; return typeof v === 'number' ? String(v).replace('.', l === 'en' ? '.' : ',') : v ?? ''; })]));
