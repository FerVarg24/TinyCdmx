import { BufferAttribute, BufferGeometry, Points, PointsMaterial } from 'three';
import type { AppContext, Point2, Road } from '../contracts';
import { ATARDECER, type ThemeName } from '../theme/palette';
import { clipSegment } from './city';

export const TRAFFIC_ROADS = ['Reforma', 'Juárez'];
const SPEED = 25; // m/s
const HEIGHT = 1.5;
/** Luces de tráfico en Noche Neón: cian casi blanco. */
export const NEON_TRAFFIC = '#9ff6ff'; // design-lint: ok · color de material, no de UI
/** Partículas por avenida y tamaño en píxeles (sin atenuación) para leerse desde la vista de isla; ajustables. */
export const TRAFFIC_COUNT = 260;
export const TRAFFIC_SIZE = 3;

/** Tramos continuos de la polilínea que quedan dentro de la isla. */
export function clipLine(line: Point2[]): Point2[][] {
  const runs: Point2[][] = [];
  for (let i = 1; i < line.length; i++) {
    const part = clipSegment(line[i - 1], line[i]);
    if (!part) continue;
    const last = runs.at(-1);
    if (last && last.at(-1) === part[0]) last.push(part[1]);
    else runs.push(part);
  }
  return runs;
}

function norm(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export function polylineLength(line: Point2[]): number {
  let total = 0;
  for (let i = 1; i < line.length; i++) total += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
  return total;
}

/** Punto a `dist` metros del inicio; da la vuelta al llegar al final (bucle). */
export function pointAlong(line: Point2[], dist: number): Point2 {
  const total = polylineLength(line);
  let d = total > 0 ? ((dist % total) + total) % total : 0;
  for (let i = 1; i < line.length; i++) {
    const seg = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
    if (d <= seg && seg > 0) {
      const t = d / seg;
      return [line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t];
    }
    d -= seg;
  }
  return line[0];
}

export interface Traffic {
  points: Points;
  update(dt: number): void;
  setTheme(name: ThemeName): void;
}

/** Partículas que recorren en bucle las vías cuyo nombre contiene `name`. Null si no hay ninguna. */
export function createTraffic(roads: Road[], name: string, count = TRAFFIC_COUNT, color: string = ATARDECER.traffic): Traffic | null {
  const key = norm(name);
  const lines = roads.filter((r) => r.name && norm(r.name).includes(key) && r.polyline.length >= 2).flatMap((r) => clipLine(r.polyline));
  if (lines.length === 0) return null;
  const lengths = lines.map(polylineLength);
  const total = lengths.reduce((a, b) => a + b, 0);
  if (total <= 0) return null;

  // Cada partícula vive sobre una polilínea (reparto proporcional a su largo) con su fase.
  const state: { line: Point2[]; dist: number; speed: number }[] = [];
  for (let i = 0; i < count; i++) {
    let pick = ((i + 0.5) / count) * total;
    let k = 0;
    while (k < lines.length - 1 && pick > lengths[k]) pick -= lengths[k++];
    state.push({ line: lines[k], dist: pick, speed: SPEED * (0.7 + ((i * 7) % 10) / 16) });
  }

  const positions = new Float32Array(count * 3);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  const points = new Points(geometry, new PointsMaterial({ color, size: TRAFFIC_SIZE, sizeAttenuation: false }));
  points.name = `traffic:${name}`;
  points.frustumCulled = false;

  const write = () => {
    state.forEach((s, i) => {
      const [x, y] = pointAlong(s.line, s.dist);
      positions.set([x, HEIGHT, -y], i * 3);
    });
    geometry.attributes.position.needsUpdate = true;
  };
  write();

  return {
    points,
    setTheme(name: ThemeName) {
      (points.material as PointsMaterial).color.set(name === 'neon' ? NEON_TRAFFIC : color);
    },
    update(dt: number) {
      for (const s of state) s.dist += s.speed * dt;
      write();
    },
  };
}

export function init(ctx: AppContext): void {
  const active: Traffic[] = [];
  for (const name of TRAFFIC_ROADS) {
    const t = createTraffic(ctx.data.roads, name);
    if (!t) continue;
    ctx.scene.add(t.points);
    active.push(t);
  }
  let current: ThemeName = 'atardecer';
  ctx.bus.on('theme-toggle', () => {
    current = current === 'atardecer' ? 'neon' : 'atardecer';
    for (const t of active) t.setTheme(current);
  });
  if (active.length === 0 || typeof requestAnimationFrame !== 'function') return;
  let last = performance.now();
  const tick = (now: number) => {
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    for (const t of active) t.update(dt);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
