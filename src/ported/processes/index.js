// Реєстр процесів. Щоб додати процес: створіть src/processes/<id>.js за зразком upsetting.js і додайте сюди.
import { extend } from '../i18n.js';
import upsetting from './upsetting.js';
import drawing from './drawing.js';
import extrusion from './extrusion.js';
import deepdrawing from './deepdrawing.js';
import rolling from './rolling.js';

const LIST = [upsetting, drawing, deepdrawing, rolling, extrusion];

export const PROCESSES = Object.fromEntries(LIST.map(p => [p.id, p]));
LIST.forEach(p => p.texts && extend(p.texts));

/** Вміст, який процес приносить із собою: замовлення, статті, дослідження */
export const PROCESS_CONTENT = LIST.map(p => p.content).filter(Boolean);
