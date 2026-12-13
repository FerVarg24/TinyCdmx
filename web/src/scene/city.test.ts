import { describe, expect, it, vi } from 'vitest';
import type { AppContext, Building, OsmData } from '../contracts';
import { ATARDECER, PALETTES } from '../theme/palette';
import { applyTheme, syncIsland } from './theme';
import { buildProcedural } from './landmarks/procedural';
import { LANDMARKS } from '../data/landmarks';
import { projectLonLat } from './landmarks';
import fixture from '../fixtures/osm-mini.json';
import { ISLAND_CENTER, ISLAND_RADIUS, ISLAND_NAME, adoptIntoIsland, buildCityGeometry, buildIsland, clipToIsland, loadCityData, splitIntoTiles, TILE_GRID } from './city';
import { Box3, InstancedMesh, Matrix4, ShaderLib } from 'three';
import { BufferGeometry, Color, EdgesGeometry, Group, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, MeshStandardMaterial, Points, PointsMaterial, Scene } from 'three';

const square = (x: number, y: number, s = 10): Building['polygon'] => [
  [x, y],
  [x + s, y],
  [x + s, y + s],
  [x, y + s],
];

const data = (buildings: Building[]): OsmData => ({ buildings, parks: [], roads: [] });

describe('city geometry', () => {
  it('places_a_single_clipped_repeatable_rooftop_batch_on_about_one_third_of_roofs', () => {
    const osm = data(Array.from({ length: 400 }, (_, i) => ({
      polygon: square(-1500 + (i % 20) * 15, -950 + Math.floor(i / 20) * 15), kind: 'house', height: 12,
    })));
    const island = buildIsland(osm);
    const props = island.getObjectByName('rooftop-props') as InstancedMesh;
    expect(props).toBeInstanceOf(InstancedMesh);
    expect(island.getObjectsByProperty('name', 'rooftop-props')).toHaveLength(1);
    expect(props.count).toBeGreaterThan(110);
    expect(props.count).toBeLessThan(170);
    expect((props.material as MeshStandardMaterial).userData.islandClip).toBe(true);
    const other = buildIsland(osm).getObjectByName('rooftop-props') as InstancedMesh;
    expect(props.instanceMatrix.array).toEqual(other.instanceMatrix.array);
    const matrix = new Matrix4();
    for (let i = 0; i < props.count; i++) {
      props.getMatrixAt(i, matrix);
      expect(matrix.elements[13]).toBeCloseTo(12 * 2.2);
    }
  });

  it('keeps_wall_detail_and_neon_emission_when_clipped_without_extra_triangles', () => {
    const scene = new Scene();
    const osm = data([{ polygon: square(0, 0), kind: 'house', height: 12 }]);
    scene.add(buildIsland(osm));
    const mesh = scene.getObjectByName('buildings') as Mesh<BufferGeometry, MeshStandardMaterial>;
    const facade = mesh.geometry.getAttribute('facade');
    expect(facade?.count).toBe(30);
    expect(facade.getX(0)).toBeCloseTo(12 * 2.2);
    expect(facade.getY(0)).toBe(facade.getY(23));
    clipToIsland(mesh.material);
    for (const theme of ['atardecer', 'neon', 'atardecer'] as const) {
      applyTheme(theme, { scene, data: osm } as AppContext);
      const shader = { ...ShaderLib.standard };
      mesh.material.onBeforeCompile(shader as never, undefined as never);
      expect(shader.vertexShader).toContain('vWorldPos');
      expect(shader.fragmentShader).toContain('abs(vWorldNormal.y) < 0.5');
      expect(shader.fragmentShader).toContain('totalEmissiveRadiance *=');
      expect(shader.fragmentShader).toContain('vIslandDist');
    }
  });

  it('clears_building_centroids_within_90m_of_a_landmark', () => {
    const [x, y] = projectLonLat(LANDMARKS[0].lon, LANDMARKS[0].lat);
    const geo = buildCityGeometry(data([
      { polygon: square(x + 84, y - 5), kind: 'house' },
      { polygon: square(x + 86, y - 5), kind: 'house' },
    ]));
    expect(geo.getAttribute('position').count).toBe(30);
    expect(geo.boundingBox!.min.x).toBeCloseTo(x + 86, 3);
  });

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

  it('shades_wall_bases_and_gives_every_kind_a_distinct_roof', () => {
    const kinds: Building['kind'][] = ['house', 'apartments', 'commercial', 'civic', 'religious', 'industrial', 'other'];
    for (const kind of kinds) {
      const geo = buildCityGeometry(data([{ polygon: square(0, 0), height: 15, kind }]));
      const col = geo.getAttribute('color');
      const base = new Color().fromBufferAttribute(col, 0);
      const top = new Color().fromBufferAttribute(col, 2);
      const roof = new Color().fromBufferAttribute(col, 24);
      for (const ch of ['r', 'g', 'b'] as const) expect(base[ch]).toBeCloseTo(top[ch] * 0.78, 5);
      expect(top.r).toBeGreaterThanOrEqual(top.b);
      expect(top.r + top.g + top.b).toBeGreaterThan(roof.r + roof.g + roof.b);
    }
  });

  it('exaggerates_height_and_varies_only_unleveled_defaults_deterministically', () => {
    const geo = buildCityGeometry(
      data([
        { polygon: square(0, 0), height: 37, kind: 'commercial' },
        { polygon: square(50, 0), levels: 4, kind: 'apartments' },
        { polygon: square(100, 0), height: 22, levels: 7, kind: 'apartments' },
      ]),
    );
    const pos = geo.getAttribute('position');
    const ys = Array.from({ length: pos.count }, (_, i) => pos.getY(i));
    expect(Math.min(...ys)).toBeCloseTo(0, 5);
    for (const h of [37, 12, 22]) expect(ys.some(y => Math.abs(y - h * 2.2) < 1e-4)).toBe(true);
    expect(Math.max(...ys)).toBeCloseTo(37 * 2.2, 4);
    const height = (x: number) => buildCityGeometry(data([
      { polygon: square(x, 0), height: 22, kind: 'apartments' },
    ])).boundingBox!.max.y;
    expect(height(0)).toBe(height(0));
    expect(height(0)).not.toBe(height(50));
    expect(height(0)).toBeGreaterThanOrEqual(Math.fround(22 * 2.2 * 0.65));
    expect(height(0)).toBeLessThanOrEqual(Math.fround(22 * 2.2 * 2.15));
  });

  const facadeShader = () => {
    const mesh = buildIsland(data([{ polygon: square(0, 0), kind: 'house', height: 12 }]))
      .getObjectByName('buildings') as Mesh<BufferGeometry, MeshStandardMaterial>;
    const shader = { ...ShaderLib.standard };
    mesh.material.onBeforeCompile(shader as never, undefined as never);
    return shader.fragmentShader;
  };

  it('facade_shader_only_affects_vertical_faces', () => {
    const fs = facadeShader();
    const gate = fs.indexOf('if (abs(vWorldNormal.y) < 0.5) {');
    expect(gate).toBeGreaterThan(-1);
    for (const token of ['floorBand', 'groundFloor', 'cornice']) {
      expect(fs.indexOf(token)).toBeGreaterThan(gate);
    }
    expect(fs).not.toContain('texture2D(facade');
  });

  it('facade_shader_has_floor_bands_and_window_grid', () => {
    const fs = facadeShader();
    expect(fs).toContain('y / 3.6');
    expect(fs).toContain('smoothstep(25.0');
    expect(fs).toContain('floorBand');
    expect(fs).toContain('groundFloor');
  });

  it('tall_buildings_are_compressed_above_40m', () => {
    const top = (height: number) => buildCityGeometry(data([
      { polygon: square(0, 0), height, kind: 'commercial' },
    ])).boundingBox!.max.y;
    expect(top(40)).toBeCloseTo(88, 3);
    expect(top(100)).toBeCloseTo(88 + 60 * 0.65, 3);
    expect(top(100)).toBeLessThan(100 * 2.2);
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
  it('keeps_all_landmarks_inside_the_compact_disk_with_room_for_their_models', () => {
    expect(ISLAND_RADIUS).toBeLessThanOrEqual(5000);
    for (const l of LANDMARKS) {
      const [x, y] = projectLonLat(l.lon, l.lat);
      expect(Math.hypot(x - ISLAND_CENTER.x, -y - ISLAND_CENTER.z), l.id).toBeLessThan(ISLAND_RADIUS - 100);
    }
  });

  it('keeps_the_projection_background_pure_black_in_both_palettes', () => {
    expect(ATARDECER.background).toBe('#000000');
    expect(PALETTES.neon.background).toBe('#000000');
  });

  it('reuses_cyan_building_edges_only_in_neon', () => {
    const scene = new Scene();
    const osm = data([{ polygon: square(0, 0), kind: 'commercial' }]);
    scene.add(buildIsland(osm));
    const ctx = { scene, data: osm } as AppContext;
    const buildings = scene.getObjectByName('buildings') as Mesh<BufferGeometry, MeshStandardMaterial>;
    applyTheme('neon', ctx);
    expect(buildings.material.color.getHexString()).toBe('7aa8d0');
    const edges = buildings.getObjectByName('building-edges') as LineSegments<EdgesGeometry, LineBasicMaterial>;
    expect(edges).toBeInstanceOf(LineSegments);
    expect(edges.geometry).toBeInstanceOf(EdgesGeometry);
    expect(edges.geometry.parameters.thresholdAngle).toBe(30);
    expect(edges.material.color).toEqual(new Color(PALETTES.neon.building.roof));
    expect(edges.visible).toBe(true);
    applyTheme('atardecer', ctx);
    expect(edges.visible).toBe(false);
    applyTheme('neon', ctx);
    expect(buildings.getObjectByName('building-edges') === edges).toBe(true);
    expect(edges.visible).toBe(true);
  });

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
    (av.material as MeshStandardMaterial).onBeforeCompile(shader as never, undefined as never);
    expect(shader.fragmentShader).toContain(`if (vIslandDist > ${ISLAND_RADIUS.toFixed(1)}) discard;`);
    const edge = scene.getObjectByName('island-edge') as Mesh;
    expect((edge.material as MeshStandardMaterial).color.getHexString()).toBe('0c1420');
  });

  it('clips_three_ground_layers_and_reuses_roads_for_neon', () => {
    const scene = new Scene();
    const osm: OsmData = {
      buildings: [], parks: [{ polygon: square(-200, 100) }], water: [{ polygon: square(-50, 50) }],
      roads: [
        { highway: 'primary', polyline: [[-8000, -ISLAND_CENTER.z], [3000, -ISLAND_CENTER.z]] },
        { highway: 'path', polyline: [[-20, 0], [30, 0]] },
        { highway: 'service', polyline: [[2300, 0], [2450, 0]] },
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
    expect(roads.geometry.boundingBox!.min.x).toBe(ISLAND_CENTER.x - ISLAND_RADIUS);
    expect(roads.geometry.boundingBox!.max.x).toBe(ISLAND_CENTER.x + ISLAND_RADIUS);
    expect(roads.geometry.boundingBox!.max.z).toBe(ISLAND_CENTER.z + 10);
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

describe('altura y canto (TCX-019)', () => {
  const topOf = (height: number) => {
    const geo = buildCityGeometry(data([{ polygon: square(0, 0), height, kind: 'commercial', levels: 1 }]));
    geo.computeBoundingBox();
    return geo.boundingBox!.max.y;
  };

  it('compresses_heights_above_40m', () => {
    expect(topOf(30)).toBeCloseTo(30 * 2.2, 3);
    expect(topOf(40)).toBeCloseTo(88, 3);
    expect(topOf(200)).toBeCloseTo(88 + 160 * 0.65, 3);
  });

  it('keeps_torre_latino_taller_than_reforma_towers', () => {
    const latino = buildProcedural('torre-latino');
    const bounds = new Box3().setFromObject(latino);
    const reformaTower = topOf(250);
    // Los hitos se escalan x1.5 al colocarse.
    expect(bounds.max.y * 1.5).toBeGreaterThan(reformaTower);
  });

  it('island_edge_is_thin_and_dark_in_both_themes', () => {
    const island = buildIsland(data([]));
    const edge = island.getObjectByName('island-edge') as Mesh;
    edge.geometry.computeBoundingBox();
    const depth = edge.geometry.boundingBox!.max.y - edge.geometry.boundingBox!.min.y;
    expect(depth).toBeGreaterThanOrEqual(35);
    expect(depth).toBeLessThanOrEqual(45);
    expect((edge.material as MeshStandardMaterial).color.getHexString()).toBe('2b2622');
    const ctx = { scene: new Scene() } as unknown as AppContext;
    ctx.scene.add(island);
    syncIsland('neon', ctx);
    expect((edge.material as MeshStandardMaterial).color.getHexString()).toBe('0c1420');
    syncIsland('atardecer', ctx);
    expect((edge.material as MeshStandardMaterial).color.getHexString()).toBe('2b2622');
  });
});

describe('mosaicos de edificios', () => {
  const spread = () => data(Array.from({ length: 300 }, (_, i) => ({
    polygon: square(-2900 + (i % 20) * 160, -300 + Math.floor(i / 20) * 160), kind: 'house' as const, height: 12,
  })));

  it('city_tiles_cover_all_buildings_with_bounds', () => {
    const osm = spread();
    const full = buildCityGeometry(osm);
    const tiles = splitIntoTiles(full, TILE_GRID);
    expect(tiles.length).toBeGreaterThan(8);
    expect(tiles.length).toBeLessThanOrEqual(TILE_GRID * TILE_GRID);
    const total = tiles.reduce((n, t) => n + t.getAttribute('position').count, 0);
    expect(total).toBe(full.getAttribute('position').count);
    for (const t of tiles) {
      expect(t.boundingSphere).not.toBeNull();
      expect(t.boundingSphere!.radius).toBeGreaterThan(0);
      for (const name of ['normal', 'color', 'facade']) expect(t.getAttribute(name).count).toBe(t.getAttribute('position').count);
    }
    // la isla dibuja los mosaicos con el mismo material que `buildings`
    const island = buildIsland(osm);
    const host = island.getObjectByName('buildings') as Mesh<BufferGeometry, MeshStandardMaterial>;
    const meshes = host.children.filter((o): o is Mesh<BufferGeometry, MeshStandardMaterial> => o instanceof Mesh && o.name.startsWith('building-tile'));
    expect(meshes.length).toBe(tiles.length);
    expect(meshes.every((m) => m.material === host.material && m.frustumCulled)).toBe(true);
    expect(meshes.reduce((n, m) => n + m.geometry.getAttribute('position').count, 0)).toBe(host.geometry.getAttribute('position').count);
  });
});
