// Єдине місце, де цех бере поточну мову (ядро гри).
export { L, getLang } from '../core/i18n.js';
export const tri = (uk, en, de) => ({ uk, en, de });
/** Підставити {ключ} у кожну мову об'єкта */
export const fill = (o, vars = {}) => Object.fromEntries(Object.entries(o).map(([l, s]) => [l, String(s).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '')]));
