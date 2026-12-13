import { describe, expect, it } from 'vitest';
import type { Building, OsmData, Point2 } from '../contracts';
import { infillBuildings, levelsFor, zoneAt } from './infill';

const rect = (x: number, y: number, w: number, h: number): Point2[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
const inBox = (p: Point2, x: number, y: number, w: number, h: number) => p[0] >= x && p[0] <= x + w && p[1] >= y && p[1] <= y + h;
const grid = (): OsmData => ({
  buildings: [],
  parks: [],
  roads: Array.from({ length: 6 }, (_, i) => ({ highway: 'residential', polyline: [[-3000, -600 + i * 120], [-1800, -600 + i * 120]] as Point2[] })),
});
const centroid = (b: Building): Point2 => [b.polygon.reduce((s, p) => s + p[0], 0) / b.polygon.length, b.polygon.reduce((s, p) => s + p[1], 0) / b.polygon.length];

describe('infill', () => {
  it('infill_fills_sparse_cells_along_roads', () => {
    const out = infillBuildings(grid());
    expect(out.length).toBeGreaterThan(100);
    for (const b of out) expect(b.levels).toBeGreaterThan(0);
    // Calles densas en OSM: no se rellena.
    const dense = grid();
    dense.buildings = Array.from({ length: 40 * 20 }, (_, i) => ({ polygon: rect(-3000 + (i % 40) * 30, -600 + Math.floor(i / 40) * 40, 8, 8), kind: 'house' as const }));
    expect(infillBuildings(dense).length).toBeLessThan(out.length / 4);
  });

  it('infill_never_overlaps_parks_water_or_osm_buildings', () => {
    const data = grid();
    data.parks = [{ polygon: rect(-2800, -700, 300, 400) }];
    data.water = [{ polygon: rect(-2200, -700, 300, 400) }];
    data.buildings = [{ polygon: rect(-2500, 0, 40, 40), kind: 'house' }];
    for (const b of infillBuildings(data)) {
      for (const p of b.polygon) {
        expect(inBox(p, -2800, -700, 300, 400)).toBe(false);
        expect(inBox(p, -2200, -700, 300, 400)).toBe(false);
        expect(inBox(p, -2500, 0, 40, 40)).toBe(false);
      }
    }
  });

  it('infill_is_deterministic', () => {
    expect(infillBuildings(grid())).toEqual(infillBuildings(grid()));
  });

  it('infill_respects_zone_heights', () => {
    const polanco = infillBuildings({ buildings: [], parks: [], roads: [{ highway: 'tertiary', polyline: [[-6400, 200], [-5200, 200]] }] });
    const colonia = infillBuildings({ buildings: [], parks: [], roads: [{ highway: 'tertiary', polyline: [[-1500, -1600], [-300, -1600]] }] });
    expect(zoneAt(...centroid(polanco[0]))).toBe('tall');
    expect(zoneAt(...centroid(colonia[0]))).toBe('low');
    for (const b of polanco) expect(b.levels).toBeGreaterThanOrEqual(6), expect(b.levels).toBeLessThanOrEqual(20);
    for (const b of colonia) expect(b.levels).toBeGreaterThanOrEqual(2), expect(b.levels).toBeLessThanOrEqual(5);
    expect(levelsFor('tall', 0.999)).toBe(20);
  });
});

describe('infill sobre datos reales', () => {
  it('infill_covers_urban_disc_on_real_osm', async () => {
    const data = (await import('../../public/data/cdmx-osm.json')).default as unknown as OsmData;
    const t0 = performance.now();
    const gen = infillBuildings(data);
    const ms = performance.now() - t0;
    const CELL = 250, C = { x: -2400, y: -100 }, R = 4600;
    const key = (x: number, y: number) => `${Math.floor(x / CELL)},${Math.floor(y / CELL)}`;
    const inDisc = (x: number, y: number) => Math.hypot(x - C.x, y - C.y) < R - CELL;
    const urban = new Set<string>();
    for (const r of data.roads) for (const [x, y] of r.polyline) if (inDisc(x, y)) urban.add(key(x, y));
    const count = new Map<string, number>();
    for (const b of [...data.buildings, ...gen]) {
      const [x, y] = centroid(b);
      count.set(key(x, y), (count.get(key(x, y)) ?? 0) + 1);
    }
    // Celdas dominadas por parque o agua no cuentan como área urbana construible.
    const green = new Set<string>();
    for (const a of [...data.parks, ...(data.water ?? [])]) {
      const [x, y] = centroid({ polygon: a.polygon } as Building);
      if (a.polygon.length > 2 && Math.abs(a.polygon[0][0] - x) + Math.abs(a.polygon[0][1] - y) > CELL * 0.6) green.add(key(x, y));
    }
    const cells = [...urban].filter(k => !green.has(k));
    const covered = cells.filter(k => (count.get(k) ?? 0) >= 5).length;
    const ratio = covered / cells.length;
    console.log(`INFILL osm=${data.buildings.length} generados=${gen.length} celdas=${cells.length} cubiertas=${covered} cobertura=${(ratio * 100).toFixed(1)}% tiempo=${ms.toFixed(0)}ms`);
    expect(ratio).toBeGreaterThan(0.85);
  }, 30000);
});
