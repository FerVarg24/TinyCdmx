import {
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  LineSegments,
  Matrix4,
  Mesh,
  Material,
  MeshStandardMaterial,
  Object3D,
  Scene,
  ShapeUtils,
  Vector2,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { AppContext, Building, OsmData, Park, Point2, Road } from '../contracts';
import osmMini from '../fixtures/osm-mini.json';
import KIND_HEIGHT from '../data/kind-height.json';
import { LANDMARKS } from '../data/landmarks';
import { infillBuildings } from './infill';
import { ATARDECER, ROOF_TONES, WALL_TONES } from '../theme/palette';

export const ISLAND_NAME = 'island';
const DATA_URL = '/data/cdmx-osm.json';
const METERS_PER_LEVEL = 3;
const VERT_EXAG = 2.2;
/** Realce vertical de maqueta: x2.2 hasta 40 m y compresión suave por encima. */
const exaggerate = (m: number): number => (m <= 40 ? m * VERT_EXAG : 88 + (m - 40) * 0.65);
const EDGE_HEIGHT = 40;
/** Canto de la losa: lo bastante alto para leerse como borde de piedra a 1280×720. */
export const SLAB_DEPTH = 140;
/** Núcleo urbano continuo del JSON local. Coordenadas de escena (x este, z sur). */
export const ISLAND_CENTER = { x: -2400, z: 100 };
export const ISLAND_RADIUS = 4600;

/** Solo para hitos: conserva el rumbo de los exteriores, no desplaza el tejido OSM. */
export function projectLonLat(lon: number, lat: number): Point2 {
  const meters = Math.PI / 180 * 6371008.8;
  const x = (lon + 99.1332) * meters * Math.cos(19.4326 * Math.PI / 180);
  const y = (lat - 19.4326) * meters;
  const dx = x - ISLAND_CENTER.x, dy = y + ISLAND_CENTER.z;
  const distance = Math.hypot(dx, dy);
  if (distance <= ISLAND_RADIUS) return [x, y];
  // Ángel y Castillo tienen rumbos cercanos: escalonarlos para separar sus bases.
  const radius = ISLAND_RADIUS - (distance > 3500 ? 170 : 360);
  return [ISLAND_CENTER.x + dx * radius / distance, -ISLAND_CENTER.z + dy * radius / distance];
}

const C = {
  ground: new Color(ATARDECER.ground),
  edge: new Color('#2b2622'), // design-lint: ok zócalo de maqueta; Neón en theme.ts
};

export function buildingHeight(b: Building): number {
  if (b.height !== undefined && b.height > 0) return b.height;
  if (b.levels !== undefined && b.levels > 0) return b.levels * METERS_PER_LEVEL;
  return KIND_HEIGHT[b.kind];
}

function rand(seed: number): number {
  let h = Math.imul(seed ^ (seed >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function shade(tones: string[], seed: number, out: Color): Color {
  return out.set(tones[Math.floor(rand(seed) * tones.length)]).multiplyScalar(0.9 + 0.2 * rand(seed + 1));
}

/** Punto del contrato (x este, y norte) dentro de la isla. */
export function insideIsland([x, y]: Point2): boolean {
  return Math.hypot(x - ISLAND_CENTER.x, -y - ISLAND_CENTER.z) <= ISLAND_RADIUS;
}

function cleanRing(poly: Point2[]): Point2[] {
  const ring = poly.slice();
  const f = ring[0];
  const l = ring[ring.length - 1];
  if (ring.length > 1 && f[0] === l[0] && f[1] === l[1]) ring.pop();
  return ring;
}

const landmarkCenters = LANDMARKS.map(l => projectLonLat(l.lon, l.lat));

/** Área y centroide ponderado por área en una pasada; cero si hay que omitir el edificio. */
function visibleArea(ring: Point2[]): number {
  let a = 0, sx = 0, sy = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[(i + 1) % ring.length];
    const cross = x1 * y2 - x2 * y1;
    a += cross;
    sx += (x1 + x2) * cross;
    sy += (y1 + y2) * cross;
  }
  if (Math.abs(a) < 2) return 0;
  const x = sx / (3 * a), y = sy / (3 * a);
  if (landmarkCenters.some(([lx, ly]) => (lx - x) ** 2 + (ly - y) ** 2 < 90 ** 2)) return 0;
  return a / 2;
}

const MAX_ROOFTOPS = 6000;

/** Incentro del triángulo más holgado: la caseta cabe incluso en una azotea cóncava. */
function rooftopSite(contour: Vector2[], faces: number[][], height: number, seed: number): Matrix4 | null {
  let radius = 0, x = 0, y = 0;
  for (const [i, j, k] of faces) {
    const a = contour[i], b = contour[j], c = contour[k];
    const u = b.distanceTo(c), v = c.distanceTo(a), w = a.distanceTo(b);
    const perimeter = u + v + w;
    const r = Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / perimeter;
    if (r <= radius) continue;
    radius = r;
    x = (a.x * u + b.x * v + c.x * w) / perimeter;
    y = (a.y * u + b.y * v + c.y * w) / perimeter;
  }
  if (radius < 0.65) return null;
  const scale = Math.min(radius / 2.5, 0.85 + 0.35 * rand(seed + 7));
  return new Matrix4().makeRotationY(Math.floor(rand(seed + 8) * 2) * Math.PI / 2)
    .scale(new Vector3(scale, scale, scale)).setPosition(x, height, -y);
}

export function tintGeometry(geo: BufferGeometry, color: Color): BufferGeometry {
  const colors = new Float32Array(geo.getAttribute('position').count * 3);
  for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return geo;
}

function buildRooftops(sites: Matrix4[]): InstancedMesh {
  const cabin = new BoxGeometry(4, 2.5, 3).translate(0, 1.25, 0);
  const tank = new CylinderGeometry(0.85, 0.95, 1.8, 10).translate(0.7, 3.4, 0);
  const geo = mergeGeometries([
    tintGeometry(cabin, new Color(0xc8c0b4)), tintGeometry(tank, new Color(0x323439)),
  ])!;
  const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  clipToIsland(mat);
  const mesh = new InstancedMesh(geo, mat, sites.length);
  mesh.name = 'rooftop-props';
  mesh.receiveShadow = true;
  sites.forEach((site, i) => mesh.setMatrixAt(i, site));
  return mesh;
}

/**
 * Todos los edificios en un solo BufferGeometry (muros + techo) con color por vértice.
 * Coordenadas del contrato (x este, y norte) → three (x, z = -y, y arriba).
 */
export function buildCityGeometry(data: OsmData, rooftops?: Matrix4[]): BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const facade: number[] = [];
  const wall = new Color(), roofColor = new Color();

  const tri = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    want: [number, number, number],
    color: Color,
  ): void => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-9) return;
    let [p, q, r] = [a, b, c];
    if (nx * want[0] + ny * want[1] + nz * want[2] < 0) {
      [q, r] = [r, q];
      nx = -nx; ny = -ny; nz = -nz;
    }
    for (const v of [p, q, r]) {
      pos.push(v[0], v[1], v[2]);
      nor.push(nx / len, ny / len, nz / len);
      const light = v[1] === 0 ? 0.78 : 1;
      col.push(color.r * light, color.g * light, color.b * light);
    }
  };

  const generated = infillBuildings(data);
  [...data.buildings, ...generated].forEach((b) => {
    const ring = cleanRing(b.polygon);
    if (ring.length < 3 || !ring.every(insideIsland)) return;
    const signedArea = visibleArea(ring);
    if (!signedArea) return;
    const sign = Math.sign(signedArea);
    // Coordenadas en decímetros: no cambia si Overpass reordena los edificios.
    const seed = Math.imul(Math.round(ring[0][0] * 10), 73856093) ^ Math.imul(Math.round(ring[0][1] * 10), 19349663);
    const height = buildingHeight(b);
    const inferred = !b.levels && height === KIND_HEIGHT[b.kind];
    const h = exaggerate(height) * (inferred ? 0.65 + 1.5 * rand(seed) : 1);
    shade(WALL_TONES[b.kind], seed + 1, wall);
    shade(ROOF_TONES, seed + 3, roofColor);
    const variation = rand(seed + 5);

    for (let k = 0; k < ring.length; k++) {
      const [x1, y1] = ring[k];
      const [x2, y2] = ring[(k + 1) % ring.length];
      const dx = x2 - x1, dy = y2 - y1;
      // Normal exterior si el anillo es antihorario; `tri` corrige el giro según `want`.
      const want: [number, number, number] = [dy * sign, 0, dx * sign];
      const A: [number, number, number] = [x1, 0, -y1];
      const B: [number, number, number] = [x2, 0, -y2];
      const A2: [number, number, number] = [x1, h, -y1];
      const B2: [number, number, number] = [x2, h, -y2];
      tri(A, B, B2, want, wall);
      tri(A, B2, A2, want, wall);
    }

    const contour = ring.map(([x, y]) => new Vector2(x, y));
    const faces = ShapeUtils.triangulateShape(contour, []);
    if (rooftops && rooftops.length < MAX_ROOFTOPS && rand(seed + 6) < 0.35) {
      const site = rooftopSite(contour, faces, h, seed);
      if (site) rooftops.push(site);
    }
    for (const [i0, i1, i2] of faces) {
      const p = (j: number): [number, number, number] => [ring[j][0], h, -ring[j][1]];
      tri(p(i0), p(i1), p(i2), [0, 1, 0], roofColor);
    }
    while (facade.length / 2 < pos.length / 3) facade.push(h, variation);
  });

  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new Float32BufferAttribute(col, 3));
  geo.setAttribute('facade', new Float32BufferAttribute(facade, 2));
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

/** Rejilla de mosaicos (TILE_GRID × TILE_GRID) en que se parte la malla de edificios para el frustum culling. */
export const TILE_GRID = 7;

/**
 * Parte la geometría de edificios en mosaicos por el centroide de cada triángulo (mismos vértices en total),
 * cada uno con su `boundingSphere`, para que la cámara descarte lo que no se ve al enfocar un hito.
 */
export function splitIntoTiles(geo: BufferGeometry, grid = TILE_GRID): BufferGeometry[] {
  const pos = geo.getAttribute('position');
  const names = Object.keys(geo.attributes);
  if (!geo.boundingBox) geo.computeBoundingBox();
  const { min, max } = geo.boundingBox!;
  const sx = grid / Math.max(1e-6, max.x - min.x), sz = grid / Math.max(1e-6, max.z - min.z);
  const cell = (i: number): number => {
    const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3, cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
    const gx = Math.min(grid - 1, Math.max(0, Math.floor((cx - min.x) * sx)));
    const gz = Math.min(grid - 1, Math.max(0, Math.floor((cz - min.z) * sz)));
    return gz * grid + gx;
  };
  const buckets = new Map<number, number[]>();
  for (let i = 0; i + 2 < pos.count; i += 3) {
    const k = cell(i);
    const list = buckets.get(k);
    if (list) list.push(i); else buckets.set(k, [i]);
  }
  const tiles: BufferGeometry[] = [];
  for (const [, starts] of [...buckets].sort((a, b) => a[0] - b[0])) {
    const tile = new BufferGeometry();
    for (const name of names) {
      const src = geo.getAttribute(name);
      const size = src.itemSize;
      const out = new Float32Array(starts.length * 3 * size);
      let o = 0;
      for (const s of starts) {
        for (let v = 0; v < 3; v++) for (let c = 0; c < size; c++) out[o++] = src.getComponent(s + v, c);
      }
      tile.setAttribute(name, new Float32BufferAttribute(out, size));
    }
    tile.computeBoundingBox();
    tile.computeBoundingSphere();
    tiles.push(tile);
  }
  return tiles;
}

/** Carga el JSON real; si falta o falla, usa el fixture. */
export async function loadCityData(fetchFn: typeof fetch = fetch): Promise<OsmData> {
  try {
    const res = await fetchFn(DATA_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = (await res.json()) as OsmData;
    if (!Array.isArray(json.buildings) || json.buildings.length === 0) throw new Error('vacío');
    return json;
  } catch {
    return osmMini as unknown as OsmData;
  }
}

function groundMesh(name: string, color: string, positions: number[], indices: number[], offset: number) {
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mat = new MeshStandardMaterial({
    color, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -offset,
  });
  clipToIsland(mat);
  const mesh = new Mesh(geo, mat);
  mesh.name = name;
  mesh.receiveShadow = true;
  return mesh;
}

function polygonLayer(name: 'parks' | 'water', polygons: Park[]) {
  const positions: number[] = [], indices: number[] = [];
  for (const { polygon } of polygons) {
    const contour = cleanRing(polygon).map(([x, y]) => new Vector2(x, y));
    if (contour.length < 3) continue;
    const base = positions.length / 3;
    const triangles = ShapeUtils.triangulateShape(contour, []);
    for (const p of contour) positions.push(p.x, 0.15, -p.y);
    for (const [a, b, c] of triangles) indices.push(base + a, base + b, base + c);
  }
  return name === 'parks'
    ? groundMesh(name, ATARDECER.park, positions, indices, 1)
    : groundMesh(name, ATARDECER.water, positions, indices, 3);
}

const ROAD_WIDTH: Record<string, number> = {
  motorway: 26, trunk: 26, primary: 20, secondary: 15, tertiary: 11,
  residential: 7, unclassified: 7, living_street: 7, pedestrian: 5, service: 5,
};
const OMIT_ROADS = new Set(['footway', 'path', 'cycleway', 'platform']);

/** Recorta incluso si ambos extremos quedan fuera del círculo. */
export function clipSegment(a: Point2, b: Point2): [Point2, Point2] | null {
  const [x, y] = a;
  const length = Math.hypot(b[0] - x, b[1] - y);
  if (!length) return null;
  const dx = (b[0] - x) / length, dy = (b[1] - y) / length;
  const cx = ISLAND_CENTER.x - x, cy = -ISLAND_CENTER.z - y;
  const along = cx * dx + cy * dy, across = cx * dy - cy * dx;
  const chordSq = ISLAND_RADIUS ** 2 - across ** 2;
  if (chordSq <= 0) return null;
  const span = Math.sqrt(chordSq);
  const start = Math.max(0, along - span), end = Math.min(length, along + span);
  if (start >= end) return null;
  return [
    start === 0 ? a : [x + dx * start, y + dy * start],
    end === length ? b : [x + dx * end, y + dy * end],
  ];
}

export function buildRoads(roads: Road[]) {
  const positions: number[] = [], indices: number[] = [];
  for (const { highway, polyline } of roads) {
    if (OMIT_ROADS.has(highway)) continue;
    const half = (ROAD_WIDTH[highway.replace(/_link$/, '')] ?? 5) / 2;
    for (let i = 1; i < polyline.length; i++) {
      const segment = clipSegment(polyline[i - 1], polyline[i]);
      if (!segment) continue;
      const [[x, y], [endX, endY]] = segment;
      const length = Math.hypot(endX - x, endY - y);
      const dx = (endX - x) / length, dy = (endY - y) / length;
      const base = positions.length / 3;
      for (const [px, py] of segment) {
        positions.push(px - dy * half, 0.3, -py - dx * half, px + dy * half, 0.3, -py + dx * half);
      }
      indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }
  return groundMesh('roads', ATARDECER.road, positions, indices, 5);
}

function buildGroundLayers(data: OsmData) {
  return [polygonLayer('parks', data.parks), polygonLayer('water', data.water ?? []), buildRoads(data.roads)];
}

/** Una misma máscara para el vidrio diurno y las ventanas encendidas de Neón. */
function buildingMaterial(): MeshStandardMaterial {
  const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  const varyings = `
    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    varying vec3 vFacade;
  `;
  mat.onBeforeCompile = shader => {
    shader.vertexShader = `attribute vec2 facade;\n${varyings}` + shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
       vWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
       // x + z sobre los ejes de la isla en mundo: la rejilla gira con el edificio.
       float horizontal = dot(vWorldPos, modelMatrix[0].xyz + modelMatrix[2].xyz);
       vFacade = vec3(facade, horizontal);`,
    );
    shader.fragmentShader = varyings + shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
       float windowLight = 0.0;
       if (abs(vWorldNormal.y) < 0.5) {
         float y = vWorldPos.y;
         vec2 cell = vec2(vFacade.z / 3.0 + vFacade.y, y / 3.6);
         vec2 d = abs(fract(cell) - 0.5);
         vec2 aa = clamp(fwidth(cell) * 0.5, 0.015, 0.5);
         vec2 size = vec2(0.23 + 0.06 * vFacade.y, 0.21);
         vec2 pane = 1.0 - smoothstep(size - aa, size + aa, d);
         float detail = 1.0 - smoothstep(0.18, 0.5, max(aa.x, aa.y));
         float glass = pane.x * pane.y * detail;
         float band = smoothstep(0.465 - aa.y, 0.465 + aa.y, d.y) * detail;
         float cornice = 1.0 - smoothstep(0.16, 0.38 + fwidth(y), vFacade.x - y);
         float tall = smoothstep(25.0, 40.0, vFacade.x);
         float floorBand = band;
         float groundFloor = 1.0 - smoothstep(3.2, 4.0, y);
         diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.78, 0.82, 0.86), vec3(0.66, 0.71, 0.78), tall), glass);
         diffuseColor.rgb *= (1.0 - 0.1 * floorBand) * (1.0 - 0.12 * cornice);
         diffuseColor.rgb *= mix(1.0, 0.8, groundFloor);
         float lit = fract(sin(dot(floor(cell), vec2(12.9898, 78.233)) + vFacade.y) * 43758.5453);
         windowLight = glass * step(0.55, lit) + (1.0 - detail) * 0.09;
       }
       totalEmissiveRadiance *= windowLight;`,
    );
  };
  return mat;
}

/** Capa que ninguna cámara ni luz renderiza: aloja la geometría completa de `buildings`. */
const HOST_LAYER = 31;

/** Isla: losa de suelo, capas planas y un solo mesh de edificios. */
export function buildIsland(data: OsmData): Group {
  const rooftops: Matrix4[] = [];
  const geo = buildCityGeometry(data, rooftops);
  const island = new Group();
  island.name = ISLAND_NAME;
  const group = new Group();
  island.add(group);

  const buildings = new Mesh(geo, buildingMaterial());
  buildings.name = 'buildings';
  buildings.castShadow = true;
  buildings.receiveShadow = true;
  // `buildings` conserva la geometría completa (bordes de Neón, tests, tema) pero no se dibuja:
  // la capa 31 no la ve ninguna cámara; sus hijos, los mosaicos, sí y se descartan por frustum.
  buildings.layers.set(HOST_LAYER);
  splitIntoTiles(geo).forEach((tg, i) => {
    const tile = new Mesh(tg, buildings.material);
    tile.name = `building-tile-${i}`;
    tile.castShadow = true;
    tile.receiveShadow = true;
    buildings.add(tile);
  });
  group.add(buildings, buildRooftops(rooftops), ...buildGroundLayers(data));

  // Losa circular con canto de piedra visible; el pivote de giro es el centro de la isla.
  const slab = new Mesh(
    new CylinderGeometry(ISLAND_RADIUS, ISLAND_RADIUS, SLAB_DEPTH, 128),
    new MeshStandardMaterial({ color: C.ground, roughness: 1, metalness: 0 }),
  );
  slab.name = 'ground';
  slab.position.y = -SLAB_DEPTH / 2 - 0.05;
  slab.receiveShadow = true;
  island.add(slab);
  const edge = new Mesh(
    new CylinderGeometry(ISLAND_RADIUS + 0.5, ISLAND_RADIUS + 0.5, EDGE_HEIGHT, 128, 1, true),
    new MeshStandardMaterial({ color: C.edge, roughness: 0.95, metalness: 0 }),
  );
  edge.name = 'island-edge';
  edge.position.set(0, -EDGE_HEIGHT / 2 - 0.05, 0);
  edge.receiveShadow = true;
  island.add(edge);
  group.position.set(-ISLAND_CENTER.x, 0, -ISLAND_CENTER.z);
  island.userData.radius = ISLAND_RADIUS;
  return island;
}

/** Objetos del mundo (coordenadas OSM) que deben girar y recortarse con la isla. */
const isWorldContent = (name: string): boolean => name === 'trees' || name === 'landmarks' || name.startsWith('traffic:');

/** Descarta en el shader todo fragmento fuera de la losa (en el espacio local del grupo de la ciudad). */
export function clipToIsland(material: Material): void {
  if (material.userData.islandClip) return;
  material.userData.islandClip = true;
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    prev?.call(material, shader, renderer);
    // Interpolar la posición, no la distancia: las cuerdas largas cruzan el interior.
    shader.vertexShader = 'varying vec2 vIslandOffset;\n' + shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      vec4 islandLocal = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        islandLocal = instanceMatrix * islandLocal;
      #endif
      vIslandOffset = islandLocal.xz - vec2(${ISLAND_CENTER.x.toFixed(1)}, ${ISLAND_CENTER.z.toFixed(1)});`,
    );
    shader.fragmentShader =
      'varying vec2 vIslandOffset;\n' +
      shader.fragmentShader.replace('void main() {', `void main() {
  float vIslandDist = length(vIslandOffset);
  if (vIslandDist > ${ISLAND_RADIUS.toFixed(1)}) discard;`);
  };
  material.needsUpdate = true;
}

/** Mueve árboles, tráfico e hitos al grupo de la isla (mismo desplazamiento y giro) y los recorta por su radio. */
export function adoptIntoIsland(scene: Scene): void {
  const inner = scene.getObjectByName(ISLAND_NAME)?.children[0];
  if (!inner) return;
  for (const obj of [...scene.children]) {
    if (!isWorldContent(obj.name)) continue;
    inner.add(obj);
    if (obj.name === 'landmarks') continue;
    const mat = (obj as Object3D & { material?: Material | Material[] }).material;
    for (const m of Array.isArray(mat) ? mat : mat ? [mat] : []) clipToIsland(m);
  }
}

function swap(ctx: AppContext, data: OsmData): void {
  const old = ctx.scene.getObjectByName(ISLAND_NAME);
  const prevRot = old?.rotation.y ?? 0;
  const adopted = old ? [...old.children[0].children].filter((o) => isWorldContent(o.name)) : [];
  if (old) {
    adopted.forEach((o) => o.removeFromParent());
    ctx.scene.remove(old);
    old.traverse((o) => {
      if (o instanceof Mesh || o instanceof LineSegments) {
        if (o instanceof InstancedMesh) o.dispose();
        o.geometry.dispose();
        (o.material as Material).dispose();
      }
    });
  }
  const island = buildIsland(data);
  island.rotation.y = prevRot;
  adopted.forEach((o) => island.children[0].add(o));
  ctx.scene.add(island);
}

// Los módulos que arrancan con el fixture pueden esperar al único intercambio de isla.
const loading = new WeakMap<AppContext, Promise<void>>();
export const cityReady = (ctx: AppContext) => loading.get(ctx) ?? Promise.resolve();

export function init(ctx: AppContext): void {
  swap(ctx, ctx.data);
  if (typeof fetch !== 'function') return;
  loading.set(ctx, loadCityData().then((data) => {
    if (data === (osmMini as unknown as OsmData)) return;
    ctx.data = data;
    swap(ctx, data);
  }));
}
