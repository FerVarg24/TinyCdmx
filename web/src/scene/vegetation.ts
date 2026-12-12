import { BufferAttribute, Color, ConeGeometry, CylinderGeometry, DynamicDrawUsage, InstancedMesh, Matrix4, MeshLambertMaterial } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { AppContext, Park, Point2 } from '../contracts';
import { PALETTES, type ThemeName } from '../theme/palette';
import { cityReady, insideIsland } from './city';

/** Árboles por m² de parque. */
export const DEFAULT_DENSITY = 0.007;
/** Tope duro para mantener la escena ligera. */
export const MAX_TREES = 9000;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pointInPolygon(p: Point2, polygon: Point2[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function area(polygon: Point2[]): number {
  let s = 0;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    s += polygon[j][0] * polygon[i][1] - polygon[i][0] * polygon[j][1];
  }
  return Math.abs(s) / 2;
}

/** Puntos de árboles dentro de los polígonos de parque, deterministas. */
export function scatterTrees(parks: Park[], density: number = DEFAULT_DENSITY): Point2[] {
  const rand = mulberry32(1521);
  const out: Point2[] = [];
  for (const park of parks) {
    const poly = park.polygon;
    if (poly.length < 3) continue;
    const want = Math.round(area(poly) * density);
    if (want <= 0) continue;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const [x, y] of poly) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    let placed = 0;
    for (let tries = 0; placed < want && tries < want * 20; tries++) {
      const p: Point2 = [minX + rand() * (maxX - minX), minY + rand() * (maxY - minY)];
      if (!pointInPolygon(p, poly) || !insideIsland(p)) continue;
      out.push(p);
      placed++;
      if (out.length >= MAX_TREES) return out;
    }
  }
  return out;
}

/** Dos tonos de copa por tema: el base y uno más oscuro. */
export function toneColors(theme: ThemeName): [Color, Color] {
  const base = new Color(PALETTES[theme].tree);
  return [base, base.clone().multiplyScalar(0.62)];
}

/** Colores (hex) con los que se tiñen las copas. */
export function treeTones(mesh: InstancedMesh): string[] {
  return (mesh.userData.tones as Color[] | undefined)?.map((c) => `#${c.getHexString()}`) ?? [];
}

/** Aplica los dos tonos del tema a las instancias (alternados de forma determinista). */
export function applyTreeTheme(mesh: InstancedMesh, theme: ThemeName): void {
  const tones = toneColors(theme);
  mesh.userData.tones = tones;
  for (let i = 0; i < mesh.count; i++) mesh.setColorAt(i, tones[(i * 7) % 3 === 0 ? 1 : 0]);
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

/** Copa + tronco en una sola geometría; el color por vértice deja el tronco marrón. */
function treeGeometry() {
  const crown = new ConeGeometry(3, 9, 5);
  crown.translate(0, 4.5 + 2, 0);
  const trunk = new CylinderGeometry(0.5, 0.7, 2.5, 5);
  trunk.translate(0, 1.25, 0);
  const paint = (g: ConeGeometry | CylinderGeometry, c: Color) => {
    const n = g.attributes.position.count;
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new BufferAttribute(a, 3));
  };
  paint(crown, new Color('#ffffff')); // design-lint: ok · color de material, no de UI
  paint(trunk, new Color('#5a4030')); // design-lint: ok · color de material, no de UI
  return mergeGeometries([crown, trunk])!;
}

/** Todos los árboles en un único InstancedMesh. Mundo (x este, y norte) → three (x, 0, -y). */
export function buildTreeMesh(points: Point2[], theme: ThemeName = 'atardecer'): InstancedMesh {
  const mesh = new InstancedMesh(treeGeometry(), new MeshLambertMaterial({ vertexColors: true }), Math.max(points.length, 1));
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  const m = new Matrix4();
  points.forEach(([x, y], i) => {
    const s = 3 * (0.6 + ((i * 37) % 11) / 10);
    m.makeScale(s, s, s).setPosition(x, 0, -y);
    mesh.setMatrixAt(i, m);
  });
  mesh.count = points.length;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.name = 'trees';
  applyTreeTheme(mesh, theme);
  return mesh;
}

export function init(ctx: AppContext): void {
  const initial = ctx.data.parks;
  let mesh = buildTreeMesh(scatterTrees(initial));
  ctx.scene.add(mesh);
  let current: ThemeName = 'atardecer';
  void cityReady(ctx).then(() => {
    if (ctx.data.parks === initial) return;
    mesh.removeFromParent();
    mesh.dispose();
    mesh.geometry.dispose();
    (mesh.material as MeshLambertMaterial).dispose();
    mesh = buildTreeMesh(scatterTrees(ctx.data.parks), current);
    ctx.scene.add(mesh);
  });
  ctx.bus.on('theme-toggle', () => {
    current = current === 'atardecer' ? 'neon' : 'atardecer';
    applyTreeTheme(mesh, current);
  });
}
