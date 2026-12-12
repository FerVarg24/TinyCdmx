import { describe, expect, it } from 'vitest';
import { PointsMaterial } from 'three';
import type { Road } from '../contracts';
import { createTraffic, pointAlong } from './traffic';
import { insideIsland } from './city';

const line: [number, number][] = [[0, 0], [100, 0], [100, 100]];
const roads: Road[] = [
  { name: 'Avenida Paseo de la Reforma', highway: 'primary', polyline: line },
  { name: 'Calle Otra', highway: 'residential', polyline: [[0, 50], [10, 50]] },
];

describe('tráfico', () => {
  it('traffic_particles_loop_along_named_road', () => {
    expect(pointAlong(line, 50)).toEqual([50, 0]);
    expect(pointAlong(line, 150)).toEqual([100, 50]);
    expect(pointAlong(line, 250)).toEqual([50, 0]); // largo 200: da la vuelta
    const t = createTraffic(roads, 'Reforma', 10)!;
    expect(t).not.toBeNull();
    t.update(1000); // mucho más que el largo: sigue sobre la vía
    const pos = t.points.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = -pos.getZ(i);
      const onRoad = (Math.abs(y) < 1e-3 && x >= -1e-3 && x <= 100.001) || (Math.abs(x - 100) < 1e-3 && y >= -1e-3 && y <= 100.001);
      expect(onRoad).toBe(true);
    }
  });

  it('traffic_skips_when_road_is_missing', () => {
    expect(createTraffic(roads, 'Juárez')).toBeNull();
    expect(createTraffic([], 'Reforma')).toBeNull();
  });

  it('trees_and_traffic_are_clipped_to_island', () => {
    const long: Road[] = [{ name: 'Reforma', highway: 'primary', polyline: [[-2500, -6000], [-2500, -1000], [-2500, 1000], [-2500, 6000]] }];
    const t = createTraffic(long, 'Reforma', 200)!;
    expect(t).not.toBeNull();
    for (const dt of [0, 3, 40, 500]) {
      t.update(dt);
      const pos = t.points.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) expect(insideIsland([pos.getX(i), -pos.getZ(i)])).toBe(true);
    }
    const away: Road[] = [{ name: 'Reforma', highway: 'primary', polyline: [[9000, 0], [9500, 0]] }];
    expect(createTraffic(away, 'Reforma')).toBeNull();
  });

  it('traffic_particles_are_visible_from_island_view', () => {
    const t = createTraffic(roads, 'Reforma')!;
    const mat = t.points.material as PointsMaterial;
    expect(t.points.geometry.attributes.position.count).toBeGreaterThanOrEqual(150);
    expect(mat.sizeAttenuation).toBe(false);
    expect(mat.size).toBeGreaterThanOrEqual(2);
    const warm = mat.color.getHex();
    t.setTheme('neon');
    const neon = mat.color;
    expect(neon.getHex()).not.toBe(warm);
    expect(neon.b).toBeGreaterThan(neon.r); // cian/blanco
    t.setTheme('atardecer');
    expect(mat.color.getHex()).toBe(warm);
  });
});
