// Lógica pura de la extracción de OSM: sin red, sin dependencias.

/** Origen local: el Zócalo (lat, lon en grados WGS84). */
export const ORIGIN = { lat: 19.4326, lon: -99.1332 };

/** Corredor Centro Histórico → Chapultepec (grados). */
export const BBOX = { south: 19.416, west: -99.205, north: 19.442, east: -99.123 };

const EARTH_R = 6371008.8;
const LEVEL_M = 3.2;

const KIND_HEIGHT = {
  house: 7,
  apartments: 22,
  commercial: 16,
  civic: 18,
  religious: 20,
  industrial: 9,
  other: 10,
};

const BUILDING_KIND = {
  house: 'house', detached: 'house', residential: 'house', terrace: 'house', semidetached_house: 'house',
  apartments: 'apartments', dormitory: 'apartments',
  commercial: 'commercial', retail: 'commercial', office: 'commercial', hotel: 'commercial', supermarket: 'commercial',
  civic: 'civic', public: 'civic', government: 'civic', school: 'civic', university: 'civic', hospital: 'civic',
  museum: 'civic', theatre: 'civic', train_station: 'civic',
  church: 'religious', cathedral: 'religious', chapel: 'religious', religious: 'religious',
  industrial: 'industrial', warehouse: 'industrial', factory: 'industrial',
};

/** lon/lat → metros locales (x este, y norte) con origen en el Zócalo. */
export function project(lon, lat) {
  const rad = Math.PI / 180;
  const x = (lon - ORIGIN.lon) * rad * EARTH_R * Math.cos(ORIGIN.lat * rad);
  const y = (lat - ORIGIN.lat) * rad * EARTH_R;
  return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
}

export function inBBox(lon, lat, bbox = BBOX) {
  return lon >= bbox.west && lon <= bbox.east && lat >= bbox.south && lat <= bbox.north;
}

function num(v) {
  if (v == null) return undefined;
  const n = parseFloat(String(v).replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

export function buildingKind(tags = {}) {
  const b = tags.building;
  if (BUILDING_KIND[b]) return BUILDING_KIND[b];
  if (tags.amenity === 'place_of_worship') return 'religious';
  if (tags.tourism === 'hotel' || tags.shop || tags.office) return 'commercial';
  if (tags.amenity || tags.tourism === 'museum') return 'civic';
  return 'other';
}

/** `height`, si no `building:levels` × 3.2 m, si no un valor por tipo. */
export function buildingHeight(tags = {}, kind = buildingKind(tags)) {
  const h = num(tags.height);
  if (h) return h;
  const levels = num(tags['building:levels']);
  if (levels) return Math.round(levels * LEVEL_M * 10) / 10;
  return KIND_HEIGHT[kind] ?? KIND_HEIGHT.other;
}

function geometryPoints(el, bbox) {
  const g = el.geometry;
  if (!Array.isArray(g) || g.length < 2) return null;
  // Se descarta la vía si ningún nodo cae dentro del corredor.
  if (!g.some((p) => p && inBBox(p.lon, p.lat, bbox))) return null;
  return g.filter(Boolean).map((p) => project(p.lon, p.lat));
}

/** Convierte la respuesta de Overpass (`out geom`) a `OsmData`. */
export function toOsmData(overpass, bbox = BBOX) {
  const data = { buildings: [], parks: [], roads: [] };
  for (const el of overpass?.elements ?? []) {
    if (el.type !== 'way') continue;
    const tags = el.tags ?? {};
    const pts = geometryPoints(el, bbox);
    if (!pts) continue;
    if (tags.building && pts.length >= 4) {
      const kind = buildingKind(tags);
      const b = { polygon: pts.slice(0, -1), height: buildingHeight(tags, kind), kind };
      const levels = num(tags['building:levels']);
      if (levels) b.levels = levels;
      data.buildings.push(b);
    } else if ((tags.leisure === 'park' || tags.leisure === 'garden' || tags.landuse === 'grass') && pts.length >= 4) {
      const p = { polygon: pts.slice(0, -1) };
      if (tags.name) p.name = tags.name;
      data.parks.push(p);
    } else if (tags.highway && tags.name) {
      data.roads.push({ polyline: pts, highway: tags.highway, name: tags.name });
    }
  }
  return data;
}

export function overpassQuery(bbox = BBOX) {
  const b = `${bbox.south},${bbox.west},${bbox.north},${bbox.east}`;
  return `[out:json][timeout:180];
(
  way["building"](${b});
  way["leisure"~"^(park|garden)$"](${b});
  way["landuse"="grass"](${b});
  way["highway"]["name"](${b});
);
out geom;`;
}
