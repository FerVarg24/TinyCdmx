import { ConeGeometry, DynamicDrawUsage, InstancedMesh, Matrix4, MeshLambertMaterial } from 'three';
import type { AppContext, Park, Point2 } from '../contracts';
import { ATARDECER } from '../theme/palette';

/** Árboles por m² de parque. */
export const DEFAULT_DENSITY = 0.004;
/** Tope duro para mantener la escena ligera. */
export const MAX_TREES = 6000;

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
      if (!pointInPolygon(p, poly)) continue;
      out.push(p);
      placed++;
      if (out.length >= MAX_TREES) return out;
    }
  }
  return out;
}

/** Todos los árboles en un único InstancedMesh. Mundo (x este, y norte) → three (x, 0, -y). */
export function buildTreeMesh(points: Point2[], color: string = ATARDECER.tree): InstancedMesh {
  const geometry = new ConeGeometry(3, 9, 5);
  geometry.translate(0, 4.5, 0);
  const mesh = new InstancedMesh(geometry, new MeshLambertMaterial({ color }), Math.max(points.length, 1));
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  const m = new Matrix4();
  points.forEach(([x, y], i) => {
    const s = 0.7 + ((i * 37) % 10) / 16;
    m.makeScale(s, s, s).setPosition(x, 0, -y);
    mesh.setMatrixAt(i, m);
  });
  mesh.count = points.length;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.name = 'trees';
  return mesh;
}

export function init(ctx: AppContext): void {
  ctx.scene.add(buildTreeMesh(scatterTrees(ctx.data.parks)));
}
