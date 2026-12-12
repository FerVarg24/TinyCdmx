import { describe, expect, it } from 'vitest';
import type { Road } from '../contracts';
import { createTraffic, pointAlong } from './traffic';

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
});
