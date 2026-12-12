// Lógica pura de la extracción de OSM: sin red, sin dependencias.

/** Origen local: el Zócalo (lat, lon en grados WGS84). */
export const ORIGIN = { lat: 19.4326, lon: -99.1332 };

/** Extremos de la isla de radio 3200 m (grados). */
export const BBOX = { south: 19.4038, west: -99.1876, north: 19.4614, east: -99.1265 };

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

const leisure = /^(park|garden|pitch|playground|recreation_ground)$/;
const landuse = /^(grass|forest|recreation_ground)$/;
const same = (a, b) => a.lon === b.lon && a.lat === b.lat;

// Unir antes de proyectar o filtrar: un tramo completo puede quedar fuera de la caja.
function* outerRings(members) {
  const parts = members
    .filter(m => m.type === 'way' && m.role === 'outer' && m.geometry?.length >= 2 && m.geometry.every(Boolean))
    .map(m => m.geometry);
  while (parts.length) {
    const ring = parts.pop().slice();
    while (!same(ring[0], ring.at(-1))) {
      const end = ring.at(-1);
      const i = parts.findIndex(p => same(end, p[0]) || same(end, p.at(-1)));
      if (i < 0) break;
      const [part] = parts.splice(i, 1);
      const next = same(end, part[0]) ? part : part.slice().reverse();
      for (let j = 1; j < next.length; j++) ring.push(next[j]);
    }
    if (ring.length >= 4 && same(ring[0], ring.at(-1))) yield ring;
  }
}

/** Convierte la respuesta de Overpass (`out geom`) a `OsmData`. */
export function toOsmData(overpass, bbox = BBOX) {
  const data = { buildings: [], parks: [], water: [], roads: [] };
  for (const el of overpass?.elements ?? []) {
    const tags = el.tags ?? {};
    if (el.type === 'relation' && tags.leisure === 'park') {
      for (const geometry of outerRings(el.members ?? [])) {
        const pts = geometryPoints({ geometry }, bbox);
        if (pts) data.parks.push({ polygon: pts.slice(0, -1), name: tags.name });
      }
    }
    if (el.type !== 'way') continue;
    const pts = geometryPoints(el, bbox);
    if (!pts) continue;
    if (tags.building && pts.length >= 4) {
      const kind = buildingKind(tags);
      const b = { polygon: pts.slice(0, -1), height: buildingHeight(tags, kind), kind };
      const levels = num(tags['building:levels']);
      if (levels) b.levels = levels;
      data.buildings.push(b);
    } else if ((leisure.test(tags.leisure) || landuse.test(tags.landuse) || ['wood', 'water'].includes(tags.natural))
      && pts.length >= 4 && same(el.geometry[0], el.geometry.at(-1))) {
      const p = { polygon: pts.slice(0, -1) };
      if (tags.name) p.name = tags.name;
      (tags.natural === 'water' ? data.water : data.parks).push(p);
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
  way["natural"="water"](${b});
  way["leisure"~"${leisure.source}"](${b});
  way["landuse"~"${landuse.source}"](${b});
  way["natural"="wood"](${b});
  relation["leisure"="park"](${b});
  way["highway"]["name"](${b});
);
out geom;`;
}
