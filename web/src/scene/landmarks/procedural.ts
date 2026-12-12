import {
  BoxGeometry,
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
} from 'three';
import { ATARDECER } from '../../theme/palette';

/** Clay mate de la maqueta: color base de todo hito (procedural o GLB). */
export const CLAY_COLOR = ATARDECER.building.base;
const ACCENT = ATARDECER.building.civic;
const ROOF = ATARDECER.building.roof;
const TALL = ATARDECER.building.tall;

export function clayMaterial(color: string = CLAY_COLOR): MeshStandardMaterial {
  return new MeshStandardMaterial({ color, roughness: 0.92, metalness: 0 });
}

/** Pieza con base apoyada en y = `y`. */
function part(geo: BufferGeometry, y: number, color: string = CLAY_COLOR, x = 0, z = 0): Mesh {
  geo.computeBoundingBox();
  const h = (geo.boundingBox!.max.y - geo.boundingBox!.min.y) / 2;
  const mesh = new Mesh(geo, clayMaterial(color));
  mesh.position.set(x, y + h, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

const box = (w: number, h: number, d: number) => new BoxGeometry(w, h, d);
const cyl = (rt: number, rb: number, h: number, seg = 24) => new CylinderGeometry(rt, rb, h, seg);

function stepped(g: Group, base: number, levels: number, h: number, shrink: number, color: string = CLAY_COLOR): number {
  let y = 0;
  for (let i = 0; i < levels; i++) {
    const s = base - i * shrink;
    g.add(part(box(s, h, s * 0.8), y, i % 2 ? ACCENT : color));
    y += h;
  }
  return y;
}

const BUILDERS: Record<string, (g: Group) => void> = {
  'templo-mayor': (g) => {
    const top = stepped(g, 90, 4, 9, 14);
    g.add(part(box(14, 8, 12), top, ROOF, -12));
    g.add(part(box(14, 8, 12), top, ACCENT, 12));
    g.add(part(box(10, 28, 30), 0, ACCENT, 0, 38)); // escalinata
  },
  'zocalo-catedral': (g) => {
    g.add(part(box(110, 28, 50), 0));
    g.add(part(box(16, 34, 16), 28, CLAY_COLOR, -34, 14));
    g.add(part(box(16, 34, 16), 28, CLAY_COLOR, 34, 14));
    g.add(part(cyl(12, 14, 14), 28, ACCENT, 0, -4));
    g.add(part(new SphereGeometry(13, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), 42, ROOF, 0, -4));
    for (const x of [-34, 34]) g.add(part(new ConeGeometry(9, 14, 12), 62, ROOF, x, 14));
  },
  'bellas-artes': (g) => {
    g.add(part(box(100, 22, 64), 0));
    g.add(part(box(70, 8, 50), 22, ACCENT));
    g.add(part(cyl(20, 24, 12), 30));
    g.add(part(new SphereGeometry(20, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), 42, ROOF));
    g.add(part(cyl(2, 2, 10, 8), 62, ACCENT));
  },
  'torre-latino': (g) => {
    g.add(part(box(50, 26, 50), 0));
    g.add(part(box(34, 70, 34), 26, TALL));
    g.add(part(box(28, 70, 28), 96, CLAY_COLOR));
    g.add(part(box(22, 40, 22), 166, TALL));
    g.add(part(cyl(1.5, 3, 34, 8), 206, ROOF));
  },
  'monumento-revolucion': (g) => {
    g.add(part(box(70, 10, 70), 0, ACCENT));
    for (const [x, z] of [[-24, -24], [24, -24], [-24, 24], [24, 24]]) g.add(part(box(10, 44, 10), 10, CLAY_COLOR, x, z));
    g.add(part(box(64, 8, 64), 54, CLAY_COLOR));
    g.add(part(cyl(18, 24, 12), 62, ACCENT));
    g.add(part(new SphereGeometry(18, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), 74, ROOF));
  },
  'angel-independencia': (g) => {
    g.add(part(box(34, 8, 34), 0, ACCENT));
    g.add(part(box(22, 14, 22), 8));
    g.add(part(cyl(5, 7, 62, 16), 22));
    g.add(part(cyl(8, 6, 4, 16), 84, ACCENT));
    g.add(part(new SphereGeometry(4, 12, 8), 88, ROOF)); // figura dorada
    g.add(part(box(16, 1.5, 3), 94, ROOF)); // alas
  },
  'castillo-chapultepec': (g) => {
    g.add(part(cyl(60, 78, 36, 14), 0, ACCENT)); // cerro
    g.add(part(box(100, 20, 44), 36));
    g.add(part(box(30, 30, 30), 36, CLAY_COLOR, -50, 0));
    g.add(part(cyl(8, 8, 26, 12), 56, ACCENT, 46, -10));
    g.add(part(new ConeGeometry(10, 10, 12), 82, ROOF, 46, -10));
    g.add(part(box(70, 6, 30), 56, ROOF, 0, 4));
  },
  'la-utopia': (g) => {
    g.add(part(cyl(30, 34, 12, 8), 0, ACCENT));
    g.add(part(new SphereGeometry(26, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), 12));
    g.add(part(cyl(2.5, 3.5, 56, 8), 38, ROOF));
    g.add(part(new SphereGeometry(6, 14, 10), 94, ROOF));
  },
};

/** Modelo procedural de un hito, con la base en y = 0. Genérico si el id no se conoce. */
export function buildProcedural(id: string): Group {
  const g = new Group();
  g.name = `procedural:${id}`;
  (BUILDERS[id] ?? ((grp: Group) => grp.add(part(box(40, 30, 40), 0))))(g);
  return g;
}
