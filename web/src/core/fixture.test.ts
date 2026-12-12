import { describe, expect, it } from 'vitest';
import type { OsmData, Point2 } from '../contracts';
import fixture from '../fixtures/osm-mini.json';

const isPoint = (p: unknown): p is Point2 =>
  Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === 'number' && Number.isFinite(n));

describe('osm fixture', () => {
  it('osm_fixture_matches_contract', () => {
    const data = fixture as unknown as OsmData;
    expect(data.buildings.length).toBeGreaterThanOrEqual(25);
    expect(data.parks).toHaveLength(1);
    for (const b of data.buildings) {
      expect(b.polygon.length).toBeGreaterThanOrEqual(3);
      expect(b.polygon.every(isPoint)).toBe(true);
      expect(b.height !== undefined || b.levels !== undefined || b.kind !== undefined).toBe(true);
      expect(typeof b.kind).toBe('string');
    }
    expect(data.parks[0].polygon.every(isPoint)).toBe(true);
    const names = data.roads.map((r) => r.name);
    expect(names).toContain('Paseo de la Reforma');
    expect(names).toContain('Avenida Juárez');
    for (const r of data.roads) {
      expect(r.polyline.length).toBeGreaterThanOrEqual(2);
      expect(r.polyline.every(isPoint)).toBe(true);
      expect(typeof r.highway).toBe('string');
    }
  });
});
