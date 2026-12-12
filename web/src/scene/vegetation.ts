import { Color, CylinderGeometry, IcosahedronGeometry, InstancedMesh, Matrix4, MeshLambertMaterial } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { AppContext, Park, Point2, Road } from '../contracts';
import { PALETTES, type ThemeName } from '../theme/palette';
import { cityReady, insideIsland, tintGeometry } from './city';

/** Árboles por m² de parque. */
export const DEFAULT_DENSITY = 0.014;
/** Tope duro para mantener la escena ligera. */
export const MAX_TREES = 18000;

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

export function toneColors(theme: ThemeName): Color[] {
  const tones = [0x5f7a43, 0x4d6938, 0x728c52, 0x7b6594].map(c => new Color(c));
  if (theme === 'neon') {
    const green = new Color(PALETTES.neon.tree);
    for (let i = 0; i < 3; i++) tones[i].lerp(green, 0.42 + i * 0.18);
  }
  return tones;
}

function treeVariants(points: Point2[], roads: Road[]): Uint8Array {
  const rand = mulberry32(1942);
  const variants = new Uint8Array(points.length);
  const candidates: number[] = [];
  const reforma = roads.filter(r => r.name?.includes('Paseo de la Reforma'))
    .flatMap(({ polyline }) => polyline.slice(1).map(([x, y], i) => {
      const [ax, ay] = polyline[i];
      const dx = x - ax, dy = y - ay;
      return { ax, ay, dx, dy, lenSq: dx * dx + dy * dy || 1 };
    }));
  points.forEach(([x, y], i) => {
    variants[i] = Math.floor(rand() * 3);
    const alameda = x >= -1400 && x <= -870 && y >= 175 && y <= 520;
    if (alameda || reforma.some(({ ax, ay, dx, dy, lenSq }) => {
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / lenSq));
      return (x - ax - dx * t) ** 2 + (y - ay - dy * t) ** 2 <= 120 ** 2;
    })) candidates.push(i);
  });
  // Muestreo sin reemplazo: el 12 % del total, solo dentro de los dos corredores.
  const count = Math.min(candidates.length, Math.round(points.length * 0.12));
  for (let i = 0; i < count; i++) {
    const j = Math.floor(rand() * candidates.length);
    variants[candidates[j]] = 3;
    candidates[j] = candidates[candidates.length - 1];
    candidates.pop();
  }
  return variants;
}

/** Colores (hex) con los que se tiñen las copas. */
export function treeTones(mesh: InstancedMesh): string[] {
  return (mesh.userData.tones as Color[] | undefined)?.map((c) => `#${c.getHexString()}`) ?? [];
}

/** El cambio de luz no modifica la especie ni la posición de cada árbol. */
export function applyTreeTheme(mesh: InstancedMesh, theme: ThemeName): void {
  const tones = toneColors(theme);
  mesh.userData.tones = tones;
  const variants = mesh.userData.variants as Uint8Array;
  for (let i = 0; i < mesh.count; i++) mesh.setColorAt(i, tones[variants[i]]);
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

/** Copa + tronco en una sola geometría; el color por vértice deja el tronco marrón. */
function treeGeometry() {
  const crown = new IcosahedronGeometry(1, 0).scale(3.1, 2.55, 2.9).translate(0, 4.35, 0);
  const trunk = new CylinderGeometry(0.36, 0.48, 2.6, 5).translate(0, 1.3, 0).toNonIndexed();
  return mergeGeometries([tintGeometry(crown, new Color(0xffffff)), tintGeometry(trunk, new Color(0x543e33))])!;
}

/** Todos los árboles en un único InstancedMesh. Mundo (x este, y norte) → three (x, 0, -y). */
export function buildTreeMesh(points: Point2[], theme: ThemeName = 'atardecer', roads: Road[] = []): InstancedMesh {
  const mesh = new InstancedMesh(treeGeometry(), new MeshLambertMaterial({ vertexColors: true }), Math.max(points.length, 1));
  mesh.userData.variants = treeVariants(points, roads);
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
  let mesh = buildTreeMesh(scatterTrees(initial), 'atardecer', ctx.data.roads);
  ctx.scene.add(mesh);
  let current: ThemeName = 'atardecer';
  void cityReady(ctx).then(() => {
    if (ctx.data.parks === initial) return;
    mesh.removeFromParent();
    mesh.dispose();
    mesh.geometry.dispose();
    (mesh.material as MeshLambertMaterial).dispose();
    mesh = buildTreeMesh(scatterTrees(ctx.data.parks), current, ctx.data.roads);
    ctx.scene.add(mesh);
  });
  ctx.bus.on('theme-toggle', () => {
    current = current === 'atardecer' ? 'neon' : 'atardecer';
    applyTreeTheme(mesh, current);
  });
}
