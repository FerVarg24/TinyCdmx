import { describe, expect, it } from 'vitest';
import { Color, InstancedMesh, Matrix4, Vector3 } from 'three';
import type { Park, Road } from '../contracts';
import realData from '../../public/data/cdmx-osm.json';
import { MAX_TREES, buildTreeMesh, pointInPolygon, scatterTrees, treeTones } from './vegetation';
import { insideIsland } from './city';

const real = realData as unknown as { parks: Park[]; roads: Road[] };

const parks: Park[] = [
  { name: 'Alameda', polygon: [[0, 0], [100, 0], [100, 100], [0, 100]] },
  { name: 'Triángulo', polygon: [[500, 500], [600, 500], [500, 600]] },
];

describe('vegetación', () => {
  it('places_trees_only_inside_park_polygons', () => {
    const trees = scatterTrees(parks, 0.01);
    expect(trees.length).toBeGreaterThan(50);
    for (const t of trees) {
      expect(parks.some((p) => pointInPolygon(t, p.polygon))).toBe(true);
    }
    expect(scatterTrees([{ polygon: [[0, 0], [1, 0]] }], 1)).toEqual([]);
  });

  it('uses_a_single_instanced_mesh_for_trees', () => {
    const trees = scatterTrees(parks, 0.01);
    const mesh = buildTreeMesh(trees);
    expect(mesh).toBeInstanceOf(InstancedMesh);
    expect(mesh.count).toBe(trees.length);
    expect(Array.isArray(mesh.material)).toBe(false);
  });

  it('scatters_at_least_2000_trees_with_real_parks', () => {
    const trees = scatterTrees(real.parks);
    expect(trees.length).toBeGreaterThanOrEqual(2000);
    const mesh = buildTreeMesh(trees);
    expect(mesh).toBeInstanceOf(InstancedMesh);
    expect(mesh.count).toBe(trees.length);
  });

  it('trees_have_varied_scale_three_greens_and_local_jacarandas', () => {
    const mesh = buildTreeMesh(scatterTrees(real.parks), 'atardecer', real.roads);
    const scales = new Set<number>();
    for (let i = 0; i < mesh.count; i += 7) {
      const m = new Matrix4();
      mesh.getMatrixAt(i, m);
      scales.add(Math.round(new Vector3().setFromMatrixScale(m).y * 100));
    }
    expect(scales.size).toBeGreaterThanOrEqual(4);
    expect(mesh.instanceColor).not.toBeNull();
    expect(treeTones(mesh)).toEqual(['#5f7a43', '#4d6938', '#728c52', '#7b6594']);
    const color = new Color();
    let purple = 0;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getColorAt(i, color);
      if (color.getHexString() === '7b6594') purple++;
    }
    expect(purple / mesh.count).toBeCloseTo(0.12, 2);
    const remote = buildTreeMesh(Array.from({ length: 50 }, () => [0, -900]));
    for (let i = 0; i < remote.count; i++) {
      remote.getColorAt(i, color);
      expect(color.getHexString()).not.toBe('7b6594');
    }
  });

  it('trees_and_traffic_are_clipped_to_island', () => {
    const outside: Park[] = [{ name: 'Fuera', polygon: [[9000, 9000], [9100, 9000], [9100, 9100], [9000, 9100]] }];
    expect(scatterTrees(outside, 0.05)).toEqual([]);
    for (const t of scatterTrees(real.parks)) expect(insideIsland(t)).toBe(true);
  });

  it('max_trees_is_about_18000_single_instanced_mesh', () => {
    expect(MAX_TREES).toBe(18000);
    const trees = scatterTrees(real.parks);
    expect(trees.length).toBeGreaterThanOrEqual(15000);
    expect(trees.length).toBeLessThanOrEqual(MAX_TREES);
    const mesh = buildTreeMesh(trees, 'atardecer', real.roads);
    expect(mesh).toBeInstanceOf(InstancedMesh);
    expect(mesh.count).toBe(trees.length);
  });

  it('about_12_percent_of_trees_are_jacaranda', () => {
    const mesh = buildTreeMesh(scatterTrees(real.parks), 'atardecer', real.roads);
    const color = new Color();
    let purple = 0;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getColorAt(i, color);
      if (color.getHexString() === '7b6594') purple++;
    }
    expect(purple / mesh.count).toBeGreaterThan(0.1);
    expect(purple / mesh.count).toBeLessThan(0.14);
  });
});
