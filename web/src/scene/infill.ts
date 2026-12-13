import type { Building, OsmData, Park, Point2 } from '../contracts';

/** Celda de densidad; por debajo de `SPARSE_BELOW` edificios OSM se rellena a lo largo de las calles. */
const CELL = 250;
const SPARSE_BELOW = 25;
const MAX_INFILL = 60000;
const SETBACK = 3;
const OMIT = new Set(['footway', 'path', 'cycleway', 'platform', 'steps', 'track', 'corridor']);
const ROAD_WIDTH: Record<string, number> = {
  motorway: 26, trunk: 26, primary: 20, secondary: 15, tertiary: 11,
  residential: 7, unclassified: 7, living_street: 7, pedestrian: 5, service: 5,
};
const ISLAND = { x: -2400, y: -100, r: 4600 };

/** Zonas altas (coordenadas locales, origen Zócalo): Polanco/Anzures y el corredor de Reforma. */
const POLANCO: Point2 = [-5800, 300];
const REFORMA: [Point2, Point2] = [[-1300, 200], [-4600, -60]];

function hash(a: number, b: number, c = 0): number {
  let h = Math.imul(a | 0, 73856093) ^ Math.imul(b | 0, 19349663) ^ Math.imul(c | 0, 83492791);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function distToSegment(px: number, py: number, a: Point2, b: Point2): number {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / len2)) : 0;
  return Math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy));
}

function inRing(x: number, y: number, ring: Point2[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export type Zone = 'tall' | 'low';

export function zoneAt(x: number, y: number): Zone {
  if (Math.hypot(x - POLANCO[0], y - POLANCO[1]) < 1500) return 'tall';
  return distToSegment(x, y, REFORMA[0], REFORMA[1]) < 450 ? 'tall' : 'low';
}

/** Niveles por zona: Polanco/Reforma 6–20, colonias 2–5. */
export function levelsFor(zone: Zone, r: number): number {
  return zone === 'tall' ? 6 + Math.floor(r * 15) : 2 + Math.floor(r * 4);
}

interface Box { x0: number; y0: number; x1: number; y1: number }

const ringBox = (ring: Point2[]): Box => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of ring) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return { x0, y0, x1, y1 };
};

/** Índice espacial por celdas: guarda índices de elementos en cada celda que toca su caja. */
class Grid {
  private cells = new Map<number, number[]>();
  constructor(private size: number) {}
  private key(i: number, j: number): number { return (i + 5000) * 20000 + (j + 5000); }
  add(id: number, b: Box): void {
    for (let i = Math.floor(b.x0 / this.size); i <= Math.floor(b.x1 / this.size); i++) {
      for (let j = Math.floor(b.y0 / this.size); j <= Math.floor(b.y1 / this.size); j++) {
        const k = this.key(i, j);
        const list = this.cells.get(k);
        if (list) list.push(id); else this.cells.set(k, [id]);
      }
    }
  }
  query(b: Box): number[] {
    const out = new Set<number>();
    for (let i = Math.floor(b.x0 / this.size); i <= Math.floor(b.x1 / this.size); i++) {
      for (let j = Math.floor(b.y0 / this.size); j <= Math.floor(b.y1 / this.size); j++) {
        for (const id of this.cells.get(this.key(i, j)) ?? []) out.add(id);
      }
    }
    return [...out];
  }
}

/**
 * Edificios sintéticos a ambos lados de las calles reales donde OSM trae pocas huellas.
 * Determinista: sin Math.random, la semilla sale de las coordenadas.
 */
export function infillBuildings(data: OsmData): Building[] {
  // Densidad OSM por celda.
  const density = new Map<string, number>();
  const cellKey = (x: number, y: number): string => `${Math.floor(x / CELL)},${Math.floor(y / CELL)}`;
  const osmBoxes = data.buildings.map(b => ringBox(b.polygon));
  const osmGrid = new Grid(40);
  osmBoxes.forEach((box, i) => {
    const k = cellKey((box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2);
    density.set(k, (density.get(k) ?? 0) + 1);
    osmGrid.add(i, box);
  });

  // Parques y agua.
  const areas: Park[] = [...data.parks, ...(data.water ?? [])];
  const areaBoxes = areas.map(a => ringBox(a.polygon));
  const areaGrid = new Grid(100);
  areaBoxes.forEach((box, i) => areaGrid.add(i, box));

  // Segmentos de calle (todas, también peatonales: ocupan suelo).
  const segs: { a: Point2; b: Point2; half: number }[] = [];
  const segGrid = new Grid(40);
  for (const road of data.roads) {
    const half = (ROAD_WIDTH[road.highway.replace(/_link$/, '')] ?? 4) / 2;
    for (let i = 1; i < road.polyline.length; i++) {
      const a = road.polyline[i - 1], b = road.polyline[i];
      segs.push({ a, b, half });
      segGrid.add(segs.length - 1, ringBox([a, b]));
    }
  }

  const occupied = new Grid(20);
  const placed: Box[] = [];
  const out: Building[] = [];

  const free = (corners: Point2[], cx: number, cy: number): boolean => {
    const box = ringBox(corners);
    if (Math.hypot(cx - ISLAND.x, cy - ISLAND.y) > ISLAND.r - 40) return false;
    for (const i of osmGrid.query({ x0: box.x0 - 3, y0: box.y0 - 3, x1: box.x1 + 3, y1: box.y1 + 3 })) {
      const o = osmBoxes[i];
      if (box.x0 - 3 < o.x1 && box.x1 + 3 > o.x0 && box.y0 - 3 < o.y1 && box.y1 + 3 > o.y0) return false;
    }
    for (const i of occupied.query(box)) {
      const o = placed[i];
      if (box.x0 - 1 < o.x1 && box.x1 + 1 > o.x0 && box.y0 - 1 < o.y1 && box.y1 + 1 > o.y0) return false;
    }
    const probes: Point2[] = [[cx, cy], ...corners];
    for (let k = 0; k < 4; k++) probes.push([(corners[k][0] + corners[(k + 1) % 4][0]) / 2, (corners[k][1] + corners[(k + 1) % 4][1]) / 2]);
    for (const i of areaGrid.query(box)) {
      const ring = areas[i].polygon;
      const ab = areaBoxes[i];
      if (box.x1 < ab.x0 || box.x0 > ab.x1 || box.y1 < ab.y0 || box.y0 > ab.y1) continue;
      if (probes.some(([x, y]) => inRing(x, y, ring))) return false;
      // Un parque pequeño dentro del lote.
      if (ring.some(([x, y]) => x > box.x0 && x < box.x1 && y > box.y0 && y < box.y1)) return false;
    }
    for (const i of segGrid.query({ x0: box.x0 - 14, y0: box.y0 - 14, x1: box.x1 + 14, y1: box.y1 + 14 })) {
      const s = segs[i];
      const clear = s.half + 1.5;
      if (probes.some(([x, y]) => distToSegment(x, y, s.a, s.b) < clear)) return false;
    }
    return true;
  };

  for (const road of data.roads) {
    if (OMIT.has(road.highway) || out.length >= MAX_INFILL) continue;
    const half = (ROAD_WIDTH[road.highway.replace(/_link$/, '')] ?? 4) / 2;
    if (road.highway === 'service' || road.highway === 'pedestrian') continue;
    for (let s = 1; s < road.polyline.length; s++) {
      const [ax, ay] = road.polyline[s - 1], [bx, by] = road.polyline[s];
      const len = Math.hypot(bx - ax, by - ay);
      if (len < 8) continue;
      const ux = (bx - ax) / len, uy = (by - ay) / len;
      for (const side of [-1, 1]) {
        let t = 4 + hash(Math.round(ax), Math.round(ay), side) * 6;
        while (t < len - 4 && out.length < MAX_INFILL) {
          const seed = Math.round(ax + ux * t) * 31 + Math.round(ay + uy * t) * 17 + side * 7;
          const width = 11 + hash(seed, 1) * 11;
          const depth = 11 + hash(seed, 2) * 9;
          const step = width + 1.5 + hash(seed, 3) * 2;
          if (t + width / 2 > len) break;
          const mid = t + width / 2;
          const off = half + SETBACK + depth / 2;
          const cx = ax + ux * mid - uy * off * side, cy = ay + uy * mid + ux * off * side;
          t += step;
          if ((density.get(cellKey(cx, cy)) ?? 0) >= SPARSE_BELOW) continue;
          const hw = width / 2, hd = depth / 2;
          const corners: Point2[] = ([[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]] as Point2[]).map(([lx, ly]) => [
            cx + ux * lx - uy * side * ly, cy + uy * lx + ux * side * ly,
          ]);
          if (!free(corners, cx, cy)) continue;
          const zone = zoneAt(cx, cy);
          const levels = levelsFor(zone, hash(seed, 4));
          const kind = zone === 'tall' ? (hash(seed, 5) < 0.5 ? 'commercial' : 'apartments')
            : (hash(seed, 5) < 0.55 ? 'house' : 'apartments');
          const idx = placed.push(ringBox(corners)) - 1;
          occupied.add(idx, placed[idx]);
          out.push({ polygon: orient(corners), levels, kind });
        }
      }
    }
  }
  return out;
}

/** Anillo antihorario. */
function orient(ring: Point2[]): Point2[] {
  let a = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i], [x2, y2] = ring[(i + 1) % ring.length];
    a += x1 * y2 - x2 * y1;
  }
  return a < 0 ? ring.slice().reverse() : ring;
}
