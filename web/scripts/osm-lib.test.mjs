import test from 'node:test';
import assert from 'node:assert/strict';
import { BBOX, buildingHeight, overpassQuery, project, toOsmData, ORIGIN, splitBbox, mergeDedupe, fetchWithRetry } from './osm-lib.mjs';

const way = (tags, pts) => ({ type: 'way', tags, geometry: pts.map(([lon, lat]) => ({ lon, lat })) });
const sq = (lon, lat, d = 0.0002) => [[lon, lat], [lon + d, lat], [lon + d, lat + d], [lon, lat + d], [lon, lat]];

test('uses_height_then_levels_then_kind_fallback', () => {
  assert.equal(buildingHeight({ building: 'yes', height: '30', 'building:levels': '5' }), 30);
  assert.equal(buildingHeight({ building: 'yes', 'building:levels': '5' }), 16);
  assert.equal(buildingHeight({ building: 'apartments' }), 22);
  assert.equal(buildingHeight({ building: 'yes' }), 10);
});

test('projects_lonlat_to_local_meters_from_zocalo', () => {
  assert.deepEqual(project(ORIGIN.lon, ORIGIN.lat), [0, 0]);
  const [x, y] = project(ORIGIN.lon + 0.01, ORIGIN.lat + 0.01);
  assert.ok(x > 1000 && x < 1100, `x=${x}`);
  assert.ok(y > 1100 && y < 1120, `y=${y}`);
  assert.ok(project(ORIGIN.lon - 0.01, ORIGIN.lat)[0] < 0);
});

test('drops_ways_outside_corridor_bbox', () => {
  const data = toOsmData({ elements: [
    way({ building: 'yes' }, sq(-99.14, 19.43)),
    way({ building: 'yes' }, sq(-98.5, 19.9)),
    way({ highway: 'primary', name: 'Lejana' }, [[-98.5, 19.9], [-98.49, 19.9]]),
  ] });
  assert.equal(data.buildings.length, 1);
  assert.equal(data.roads.length, 0);
});

test('keeps_named_roads_reforma_and_juarez', () => {
  const data = toOsmData({ elements: [
    way({ highway: 'primary', name: 'Paseo de la Reforma' }, [[-99.17, 19.427], [-99.16, 19.43]]),
    way({ highway: 'secondary', name: 'Avenida Juárez' }, [[-99.145, 19.4345], [-99.14, 19.4345]]),
    way({ highway: 'service' }, [[-99.15, 19.43], [-99.149, 19.43]]),
  ] });
  assert.deepEqual(data.roads.map((r) => r.name).sort(), ['Avenida Juárez', 'Paseo de la Reforma']);
});

test('bbox_spans_the_whole_island_and_query_includes_green_areas_and_water', () => {
  const [west, south] = project(BBOX.west, BBOX.south);
  const [east, north] = project(BBOX.east, BBOX.north);
  assert.ok(west <= -5700 && east >= 700 && south <= -3200 && north >= 3200);
  const query = overpassQuery();
  for (const filter of ['way["natural"="water"]', 'way["natural"="wood"]', 'relation["leisure"="park"]',
    'park|garden|pitch|playground|recreation_ground', 'grass|forest|recreation_ground']) {
    assert.ok(query.includes(filter), filter);
  }
  const tags = [{ natural: 'wood' }, { landuse: 'forest' }, { leisure: 'pitch' },
    { leisure: 'playground' }, { landuse: 'recreation_ground' }, { leisure: 'recreation_ground' }];
  const elements = tags.map(t => way(t, sq(-99.17, 19.45)));
  elements.push(way({ natural: 'water', name: 'Lago' }, sq(-99.16, 19.41)));
  const data = toOsmData({ elements });
  assert.equal(data.parks.length, tags.length);
  assert.equal(data.water.length, 1);
  assert.equal(data.water[0].name, 'Lago');
});

test('joins_reversed_outer_ways_ignoring_inner_and_incomplete_rings', () => {
  const [a, b, c, d] = sq(-99.15, 19.43);
  const outer = pts => ({ ...way({}, pts), role: 'outer' });
  const members = [
    outer([a,b]), outer([d,c]), outer([b,c]), outer([a,d]),
    outer(sq(-99.16, 19.44)), outer(sq(-99.17, 19.43).slice(1)),
    { ...way({}, sq(-99.15, 19.43)), role: 'inner' },
  ];
  const { parks } = toOsmData({ elements: [{ type: 'relation', tags: { leisure: 'park', name: 'Parque' }, members }] });
  assert.deepEqual(parks.map(p => p.polygon.length), [4, 4]);
  assert.ok(parks.every(p => p.name === 'Parque'));
  assert.deepEqual(parks[1].polygon, [a, d, c, b].map(([lon, lat]) => project(lon, lat)));
});

test('splits_bbox_into_grid_of_quadrants', () => {
  const cells = splitBbox(BBOX, 3);
  assert.equal(cells.length, 9);
  assert.equal(Math.min(...cells.map(c => c.south)), BBOX.south);
  assert.equal(Math.max(...cells.map(c => c.north)), BBOX.north);
  assert.equal(Math.min(...cells.map(c => c.west)), BBOX.west);
  assert.ok(Math.abs(Math.max(...cells.map(c => c.east)) - BBOX.east) < 1e-9);
  assert.ok(cells.every(c => c.south < c.north && c.west < c.east));
  const area = cells.reduce((s, c) => s + (c.north - c.south) * (c.east - c.west), 0);
  assert.ok(Math.abs(area - (BBOX.north - BBOX.south) * (BBOX.east - BBOX.west)) < 1e-9);
});

test('merges_and_dedupes_elements_by_osm_id', () => {
  const a = { type: 'way', id: 1, tags: { building: 'yes' } };
  const b = { type: 'relation', id: 1, tags: { leisure: 'park' } };
  const c = { type: 'way', id: 2, tags: { building: 'yes' } };
  const merged = mergeDedupe([{ elements: [a, b] }, { elements: [{ ...a }, c] }, null]);
  assert.equal(merged.elements.length, 3);
  assert.deepEqual(merged.elements.map(e => `${e.type}/${e.id}`), ['way/1', 'relation/1', 'way/2']);
});

test('retries_with_backoff_on_429', async () => {
  const waits = [];
  let calls = 0;
  const fetchFn = async () => (++calls < 3
    ? { ok: false, status: 429, json: async () => ({}) }
    : { ok: true, status: 200, json: async () => ({ elements: [1] }) });
  const body = await fetchWithRetry('http://x', 'q', { fetchFn, sleep: async ms => waits.push(ms), baseDelay: 100 });
  assert.deepEqual(body, { elements: [1] });
  assert.equal(calls, 3);
  assert.deepEqual(waits, [100, 200]);
  await assert.rejects(fetchWithRetry('http://x', 'q', {
    fetchFn: async () => ({ ok: false, status: 504, json: async () => ({}) }), sleep: async () => {}, retries: 2 }), /504/);
});
