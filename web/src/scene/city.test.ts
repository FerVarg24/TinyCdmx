import { describe, expect, it, vi } from 'vitest';
import type { AppContext, Building, OsmData } from '../contracts';
import { ATARDECER, PALETTES } from '../theme/palette';
import { applyTheme } from './theme';
import fixture from '../fixtures/osm-mini.json';
import { ISLAND_CENTER, ISLAND_RADIUS, ISLAND_NAME, adoptIntoIsland, buildCityGeometry, buildIsland, loadCityData } from './city';
import { BufferGeometry, Color, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Points, PointsMaterial, Scene } from 'three';

const square = (x: number, y: number, s = 10): Building['polygon'] => [
  [x, y],
  [x + s, y],
  [x + s, y + s],
  [x, y + s],
];

const data = (buildings: Building[]): OsmData => ({ buildings, parks: [], roads: [] });

describe('city geometry', () => {
  it('merges_all_buildings_into_one_geometry', () => {
    const geo = buildCityGeometry(
      data([
        { polygon: square(0, 0), height: 10, kind: 'house' },
        { polygon: square(50, 0), height: 20, kind: 'commercial' },
        { polygon: square(100, 0), height: 30, kind: 'civic' },
      ]),
    );
    const pos = geo.getAttribute('position');
    // Cada edificio: 4 muros (8 triángulos) + techo (2 triángulos) = 10 triángulos.
    expect(pos.count).toBe(3 * 10 * 3);
    expect(geo.getAttribute('color').count).toBe(pos.count);
    expect(geo.getAttribute('normal').count).toBe(pos.count);
  });

  it('assigns_warm_palette_vertex_colors', () => {
    const geo = buildCityGeometry(
      data([
        { polygon: square(0, 0), height: 10, kind: 'house' },
        { polygon: square(50, 0), height: 120, kind: 'commercial' },
      ]),
    );
    const col = geo.getAttribute('color');
    const allowed = [
      ATARDECER.building.base,
      ATARDECER.building.civic,
      ATARDECER.building.tall,
      ATARDECER.building.roof,
    ].map((hex) => {
      const n = parseInt(hex.slice(1), 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
    });
    for (let i = 0; i < col.count; i++) {
      const c = [col.getX(i), col.getY(i), col.getZ(i)];
      // Tolerancia por la variación sutil por edificio y la conversión sRGB→lineal.
      const near = allowed.some((a) => a.every((v, k) => Math.abs(srgb(v) - Math.abs(c[k])) < 0.2 || Math.abs(v - c[k]) < 0.2));
      expect(near).toBe(true);
      // Cálidos: rojo >= azul.
      expect(c[0]).toBeGreaterThanOrEqual(c[2] - 1e-6);
    }
  });

  it('extrudes_buildings_to_contract_height', () => {
    const geo = buildCityGeometry(
      data([
        { polygon: square(0, 0), height: 37, kind: 'commercial' },
        { polygon: square(50, 0), levels: 4, kind: 'apartments' },
      ]),
    );
    const pos = geo.getAttribute('position');
    const ys = Array.from({ length: pos.count }, (_, i) => pos.getY(i));
    expect(Math.min(...ys)).toBeCloseTo(0, 5);
    expect(ys.some((y) => Math.abs(y - 37) < 1e-4)).toBe(true);
    // levels → 3 m por piso.
    expect(ys.some((y) => Math.abs(y - 12) < 1e-4)).toBe(true);
    expect(Math.max(...ys)).toBeCloseTo(37, 4);
  });

  it('falls_back_to_fixture_when_osm_json_missing', async () => {
    const missing = vi.fn(async () => new Response('nope', { status: 404 }));
    const fromMissing = await loadCityData(missing as unknown as typeof fetch);
    expect(fromMissing.buildings.length).toBe((fixture as unknown as OsmData).buildings.length);

    const boom = vi.fn(async () => {
      throw new Error('network');
    });
    const fromError = await loadCityData(boom as unknown as typeof fetch);
    expect(fromError.buildings.length).toBe((fixture as unknown as OsmData).buildings.length);

    const real = { buildings: [{ polygon: square(0, 0), height: 5, kind: 'house' }], parks: [], roads: [] };
    const ok = vi.fn(async () => new Response(JSON.stringify(real), { status: 200 }));
    expect((await loadCityData(ok as unknown as typeof fetch)).buildings).toHaveLength(1);
  });
});

describe('city island', () => {
  it('clips_neon_avenues_and_recolors_the_edge', () => {
    const scene = new Scene();
    const osm = data([]);
    osm.roads.push({ highway: 'primary', polyline: [[0, 0], [900, 0]] });
    const island = buildIsland(osm);
    // Escena antigua sin capa de calles.
    island.getObjectByName('roads')?.removeFromParent();
    scene.add(island);
    applyTheme('neon', { scene, data: osm } as AppContext);
    const av = scene.getObjectByName('avenues') as Mesh;
    const shader = { vertexShader: '#include <project_vertex>', fragmentShader: 'void main() {' };
    (av.material as MeshBasicMaterial).onBeforeCompile(shader as never, undefined as never);
    expect(shader.fragmentShader).toContain(`if (vIslandDist > ${ISLAND_RADIUS.toFixed(1)}) discard;`);
    const edge = scene.getObjectByName('island-edge') as Mesh;
    expect((edge.material as MeshStandardMaterial).color).toEqual(new Color(PALETTES.neon.ground).multiplyScalar(0.78));
  });

  it('clips_three_ground_layers_and_reuses_roads_for_neon', () => {
    const scene = new Scene();
    const osm: OsmData = {
      buildings: [], parks: [{ polygon: square(-200, 100) }], water: [{ polygon: square(-50, 50) }],
      roads: [
        { highway: 'primary', polyline: [[-6000, 0], [1000, 0]] },
        { highway: 'path', polyline: [[-20, 0], [30, 0]] },
        { highway: 'service', polyline: [[800, 0], [950, 0]] },
      ],
    };
    const island = buildIsland(osm);
    scene.add(island);
    const ctx = { scene, data: osm } as AppContext;
    for (const name of ['parks', 'water', 'roads']) {
      const layer = island.getObjectByName(name) as Mesh;
      expect(layer?.parent === island.children[0]).toBe(true);
      const mat = layer.material as MeshStandardMaterial;
      expect(mat.roughness).toBe(1);
      expect(mat.polygonOffset).toBe(true);
      const shader = { vertexShader: '#include <project_vertex>', fragmentShader: 'void main() {' };
      mat.onBeforeCompile(shader as never, undefined as never);
      expect(shader.fragmentShader).toContain(`if (vIslandDist > ${ISLAND_RADIUS.toFixed(1)}) discard;`);
      const pos = layer.geometry.getAttribute('position');
      expect(pos.count).toBe(4);
      expect(pos.getY(0)).toBeCloseTo(name === 'roads' ? 0.3 : 0.15);
    }
    const roads = island.getObjectByName('roads') as Mesh<BufferGeometry, MeshStandardMaterial>;
    roads.geometry.computeBoundingBox();
    expect(roads.geometry.boundingBox!.min.x).toBe(-5700);
    expect(roads.geometry.boundingBox!.max.x).toBe(700);
    expect(roads.geometry.boundingBox!.max.z).toBe(10);
    applyTheme('neon', ctx);
    expect(island.getObjectByName('avenues')).toBeUndefined();
    expect(roads.material.color.getHex()).toBe(0);
    expect(roads.material.emissive).toEqual(new Color(PALETTES.neon.road));
    expect(roads.material.emissiveIntensity).toBe(1.5);
    applyTheme('atardecer', ctx);
    expect(roads.material.emissiveIntensity).toBe(0);
    expect(roads.material.color).toEqual(new Color(ATARDECER.road));
  });

  it('buildings_outside_island_are_clipped', () => {
    const cx = ISLAND_CENTER.x;
    const cy = -ISLAND_CENTER.z; // contrato: y norte
    const geo = buildCityGeometry(
      data([
        { polygon: square(cx, cy), height: 10, kind: 'house' },
        { polygon: square(cx + ISLAND_RADIUS + 200, cy), height: 10, kind: 'house' },
        { polygon: square(cx, cy - ISLAND_RADIUS - 200), height: 10, kind: 'house' },
        // Cruza el borde: tampoco se dibuja a medias.
        { polygon: square(cx + ISLAND_RADIUS - 5, cy), height: 10, kind: 'house' },
      ]),
    );
    expect(geo.getAttribute('position').count).toBe(1 * 10 * 3);
  });

  it('island_has_visible_base_edge', () => {
    const island = buildIsland(data([{ polygon: square(ISLAND_CENTER.x, -ISLAND_CENTER.z), height: 10, kind: 'house' }]));
    const ground = island.getObjectByName('ground') as Mesh;
    const edge = island.getObjectByName('island-edge') as Mesh;
    expect(ground).toBeDefined();
    expect(edge).toBeDefined();
    ground.geometry.computeBoundingBox();
    const gb = ground.geometry.boundingBox!;
    // Losa circular de radio ISLAND_RADIUS con canto de al menos 10 m.
    expect(gb.max.x - gb.min.x).toBeCloseTo(ISLAND_RADIUS * 2, 0);
    expect(gb.max.y - gb.min.y).toBeGreaterThanOrEqual(10);
    expect(ground.position.y + gb.max.y).toBeLessThanOrEqual(0);
    // Canto en tono piedra: ni negro ni igual al suelo.
    const edgeColor = (edge.material as unknown as { color: { getHex(): number } }).color.getHex();
    const groundColor = (ground.material as unknown as { color: { getHex(): number } }).color.getHex();
    expect(edgeColor).not.toBe(0);
    expect(edgeColor).not.toBe(groundColor);
    // La ciudad queda centrada en el pivote de giro.
    const buildings = island.getObjectByName('buildings')!;
    expect(buildings.parent!.position.x).toBeCloseTo(-ISLAND_CENTER.x, 5);
    expect(buildings.parent!.position.z).toBeCloseTo(-ISLAND_CENTER.z, 5);
  });
});

describe('world content follows the island', () => {
  const sceneWithIsland = (): Scene => {
    const scene = new Scene();
    scene.add(buildIsland(data([])));
    return scene;
  };

  it('trees_and_traffic_are_adopted_by_the_island_group', () => {
    const scene = sceneWithIsland();
    const trees = new Mesh(new BufferGeometry(), new MeshBasicMaterial());
    trees.name = 'trees';
    const traffic = new Points(new BufferGeometry(), new PointsMaterial());
    traffic.name = 'traffic:Reforma';
    const landmarks = new Group();
    landmarks.name = 'landmarks';
    scene.add(trees, traffic, landmarks);
    adoptIntoIsland(scene);
    const inner = scene.getObjectByName(ISLAND_NAME)!.children[0];
    expect(trees.parent).toBe(inner);
    expect(traffic.parent).toBe(inner);
    expect(landmarks.parent).toBe(inner);
    // Idempotente: una segunda pasada no mueve nada.
    adoptIntoIsland(scene);
    expect(trees.parent).toBe(inner);
  });

  it('adopted_materials_discard_fragments_outside_island_radius', () => {
    const scene = sceneWithIsland();
    const traffic = new Points(new BufferGeometry(), new PointsMaterial());
    traffic.name = 'traffic:Reforma';
    scene.add(traffic);
    adoptIntoIsland(scene);
    const shader = { vertexShader: '#include <project_vertex>\n', fragmentShader: 'void main() {\n', uniforms: {} as Record<string, unknown> };
    (traffic.material as PointsMaterial).onBeforeCompile!(shader as never, undefined as never);
    expect(shader.vertexShader).toContain('vIslandOffset');
    expect(shader.fragmentShader).toContain('vIslandDist = length(vIslandOffset)');
    expect(shader.fragmentShader).toContain('discard');
    expect(JSON.stringify(shader)).toContain(String(ISLAND_RADIUS));
  });
});

function srgb(v: number): number {
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}
