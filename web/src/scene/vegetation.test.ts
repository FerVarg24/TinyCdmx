import { describe, expect, it } from 'vitest';
import { InstancedMesh } from 'three';
import type { Park } from '../contracts';
import { buildTreeMesh, pointInPolygon, scatterTrees } from './vegetation';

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
});
