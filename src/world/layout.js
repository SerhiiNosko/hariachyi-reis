// Розкладка регіону без THREE: вода, рельєф, дороги, сітка висот. Її беруть і світ, і тести.
import east from './regions/east.js';
import kremenchuk from './regions/kremenchuk.js';
import kyiv from './regions/kyiv.js';
import { withTowns } from './community.js';
import { createRivers } from './river.js';
import { landUse } from './land.js';
import { createRoads } from './roads.js';
import { HALF, createRelief, createTerrain } from './terrain.js';

/** Збудовані регіони: id → дані */
export const REGIONS = { east, kremenchuk, kyiv };

/** Списки, яких у регіоні може не бути */
const NONE = { places: [], wayside: [], villages: [], walks: [], sides: [], streams: [], hills: [], pines: [], woods: [], zones: [], reserve: [], wide: [] };

export function createLayout(id = 'east') {
  const data = REGIONS[id], map = withTowns({ ...NONE, ...data }); if (!data) throw new RangeError(`Немає регіону «${id}», є: ${Object.keys(REGIONS).join(', ')}`);
  if (map.half !== HALF) throw new RangeError(`Регіон «${id}»: half ${map.half}, а сітка рельєфу – ${HALF}`);
  const rivers = createRivers(map), roads = createRoads(createRelief(map, rivers), map, rivers), land = landUse(roads);
  roads.network.landAt = land.kindAt;
  return { map, roads, terrain: createTerrain(roads), land };
}
