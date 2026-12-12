import test from 'node:test';
import assert from 'node:assert/strict';
import { buildingHeight, project, toOsmData, ORIGIN } from './osm-lib.mjs';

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
