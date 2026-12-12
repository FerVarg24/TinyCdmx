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
function part(geo: BufferGeometry, y: number, color: string = CLAY_COLOR, x = 0, z = 0, name = ''): Mesh {
  geo.computeBoundingBox();
  const h = (geo.boundingBox!.max.y - geo.boundingBox!.min.y) / 2;
  const mesh = new Mesh(geo, clayMaterial(color));
  mesh.name = name;
  mesh.position.set(x, y + h, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

const box = (w: number, h: number, d: number) => new BoxGeometry(w, h, d);
const cyl = (rt: number, rb: number, h: number, seg = 24) => new CylinderGeometry(rt, rb, h, seg);

const dome = (r: number) => new SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);

/** Pirámide escalonada: `levels` niveles que se angostan; devuelve la altura total. */
function stepped(g: Group, base: number, levels: number, h: number, shrink: number): number {
  let y = 0;
  for (let i = 0; i < levels; i++) {
    const s = base - i * shrink;
    g.add(part(box(s, h, s * 0.8), y, i % 2 ? ACCENT : CLAY_COLOR, 0, 0, `nivel-${i + 1}`));
    y += h;
  }
  return y;
}

const BUILDERS: Record<string, (g: Group) => void> = {
  // Basamento escalonado con los dos templos (Tláloc y Huitzilopochtli) y su escalinata.
  'templo-mayor': (g) => {
    const top = stepped(g, 100, 4, 10, 14);
    g.add(part(box(18, 16, 14), top, ROOF, -13, 0, 'templo-tlaloc'));
    g.add(part(box(18, 16, 14), top, ACCENT, 13, 0, 'templo-huitzilopochtli'));
    g.add(part(box(14, 30, 28), 0, ACCENT, 0, 42, 'escalinata'));
  },
  // Fachada ancha, dos torres con aguja y cúpula central.
  'zocalo-catedral': (g) => {
    g.add(part(box(120, 30, 54), 0, CLAY_COLOR, 0, 0, 'nave'));
    for (const x of [-38, 38]) {
      g.add(part(box(18, 40, 18), 30, CLAY_COLOR, x, 18, 'torre'));
      g.add(part(new ConeGeometry(11, 18, 12), 70, ROOF, x, 18, 'aguja'));
    }
    g.add(part(cyl(14, 16, 16), 30, ACCENT, 0, -6, 'tambor'));
    g.add(part(dome(15), 46, ROOF, 0, -6, 'cupula'));
  },
  // Cuerpo con dos alas bajas y la cúpula central.
  'bellas-artes': (g) => {
    g.add(part(box(70, 26, 70), 0, CLAY_COLOR, 0, 0, 'cuerpo'));
    g.add(part(box(44, 16, 60), 0, ACCENT, -57, 0, 'ala-oeste'));
    g.add(part(box(44, 16, 60), 0, ACCENT, 57, 0, 'ala-este'));
    g.add(part(cyl(22, 26, 14), 26, ACCENT, 0, 0, 'tambor'));
    g.add(part(dome(22), 40, ROOF, 0, 0, 'cupula'));
    g.add(part(cyl(2, 2, 10, 8), 62, ACCENT, 0, 0, 'linterna'));
  },
  // Prisma esbelto escalonado con antena.
  'torre-latino': (g) => {
    g.add(part(box(50, 26, 50), 0, CLAY_COLOR, 0, 0, 'zocalo'));
    g.add(part(box(34, 70, 34), 26, TALL, 0, 0, 'prisma-1'));
    g.add(part(box(28, 70, 28), 96, CLAY_COLOR, 0, 0, 'prisma-2'));
    g.add(part(box(22, 40, 22), 166, TALL, 0, 0, 'prisma-3'));
    g.add(part(cyl(1.5, 3, 34, 8), 206, ROOF, 0, 0, 'antena'));
  },
  // Cuatro pilares unidos por cuatro arcos y la cúpula encima.
  'monumento-revolucion': (g) => {
    g.add(part(box(76, 10, 76), 0, ACCENT, 0, 0, 'plataforma'));
    for (const [x, z] of [[-24, -24], [24, -24], [-24, 24], [24, 24]]) g.add(part(box(12, 44, 12), 10, CLAY_COLOR, x, z, 'pilar'));
    g.add(part(box(48, 10, 10), 54, CLAY_COLOR, 0, -24, 'arco-norte'));
    g.add(part(box(48, 10, 10), 54, CLAY_COLOR, 0, 24, 'arco-sur'));
    g.add(part(box(10, 10, 48), 54, CLAY_COLOR, -24, 0, 'arco-oeste'));
    g.add(part(box(10, 10, 48), 54, CLAY_COLOR, 24, 0, 'arco-este'));
    g.add(part(cyl(18, 24, 12), 64, ACCENT, 0, 0, 'tambor'));
    g.add(part(dome(18), 76, ROOF, 0, 0, 'cupula'));
  },
  // Columna con la Victoria alada en lo alto.
  'angel-independencia': (g) => {
    g.add(part(box(36, 8, 36), 0, ACCENT, 0, 0, 'base'));
    g.add(part(box(24, 14, 24), 8, CLAY_COLOR, 0, 0, 'pedestal'));
    g.add(part(cyl(5, 7, 62, 16), 22, CLAY_COLOR, 0, 0, 'columna'));
    g.add(part(cyl(8, 6, 4, 16), 84, ACCENT, 0, 0, 'capitel'));
    g.add(part(new SphereGeometry(4, 12, 8), 88, ROOF, 0, 0, 'victoria'));
    g.add(part(box(18, 1.5, 3), 94, ROOF, 0, 0, 'victoria-alas'));
  },
  // El palacio sobre su cerro, con torreón y mirador.
  'castillo-chapultepec': (g) => {
    g.add(part(cyl(60, 78, 36, 14), 0, ACCENT, 0, 0, 'cerro'));
    g.add(part(box(100, 20, 44), 36, CLAY_COLOR, 0, 0, 'palacio'));
    g.add(part(box(30, 30, 30), 36, CLAY_COLOR, -50, 0, 'ala-poniente'));
    g.add(part(cyl(8, 8, 26, 12), 56, ACCENT, 46, -10, 'torreon'));
    g.add(part(new ConeGeometry(10, 10, 12), 82, ROOF, 46, -10, 'torreon-techo'));
    g.add(part(box(70, 6, 30), 56, ROOF, 0, 4, 'mirador'));
  },
  // Pieza distintiva: plataforma octagonal, cúpula, aguja y orbe.
  'la-utopia': (g) => {
    g.add(part(cyl(34, 38, 12, 8), 0, ACCENT, 0, 0, 'plataforma'));
    g.add(part(dome(28), 12, CLAY_COLOR, 0, 0, 'cupula'));
    g.add(part(cyl(2.5, 3.5, 56, 8), 40, ROOF, 0, 0, 'aguja'));
    g.add(part(new SphereGeometry(6, 14, 10), 96, ROOF, 0, 0, 'orbe'));
  },
};

/** Modelo procedural de un hito, con la base en y = 0. Genérico si el id no se conoce. */
export function buildProcedural(id: string): Group {
  const g = new Group();
  g.name = `procedural:${id}`;
  (BUILDERS[id] ?? ((grp: Group) => grp.add(part(box(50, 50, 50), 0, CLAY_COLOR, 0, 0, 'cuerpo'))))(g);
  return g;
}
