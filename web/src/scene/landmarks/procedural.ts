import {
  BoxGeometry,
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Shape,
  SphereGeometry,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ATARDECER, LANDMARK_TONES as paint } from '../../theme/palette';

/** Acabado por defecto para GLB y modelos desconocidos. */
export const CLAY_COLOR = ATARDECER.building.base;

export function clayMaterial(color: string = CLAY_COLOR): MeshStandardMaterial {
  return new MeshStandardMaterial({ color, roughness: 0.92, metalness: 0 });
}

/** Pieza con base apoyada en y = `y`. */
function part(geo: BufferGeometry, y: number, color: string = CLAY_COLOR, x = 0, z = 0, name = ''): Mesh {
  geo.computeBoundingBox();
  const mesh = new Mesh(geo, clayMaterial(color));
  mesh.name = name;
  mesh.position.set(x, y - geo.boundingBox!.min.y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

const box = (w: number, h: number, d: number) => new BoxGeometry(w, h, d);
const cyl = (rt: number, rb: number, h: number, seg = 24) => new CylinderGeometry(rt, rb, h, seg);

const dome = (r: number) => new SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);

function arch() {
  const shape = new Shape();
  shape.moveTo(-18, 0);
  shape.absarc(0, 0, 18, Math.PI, 0, true);
  shape.lineTo(18, 24);
  shape.lineTo(-18, 24);
  shape.closePath();
  return new ExtrudeGeometry(shape, { depth: 12, bevelEnabled: false }).translate(0, 0, -6);
}

const BUILDERS: Record<string, (g: Group) => void> = {
  // Basamento escalonado con los dos templos (Tláloc y Huitzilopochtli) y su escalinata.
  'templo-mayor': (g) => {
    for (let i = 0; i < 5; i++) {
      const width = 100 - 13 * i;
      const talud = cyl((width - 6) / Math.SQRT2, width / Math.SQRT2, 6, 4)
        .rotateY(Math.PI / 4).scale(1, 1, 0.8);
      g.add(part(talud, i * 8, paint.stone, 0, 0, `nivel-${i + 1}`));
      g.add(part(box(width - 4, 2, (width - 4) * 0.8), i * 8 + 6, paint.volcanic, 0, 0, `tablero-${i + 1}`));
    }
    const top = 40, rise = top / 12;
    for (let i = 0; i < 12; i++) {
      const depth = 40 - 3.2 * i;
      g.add(part(box(28, rise, depth), i * rise, paint.marble, 0, 16 + depth / 2, `escalon-${i + 1}`));
    }
    g.add(part(box(17, 14, 14), top, paint.glass, -12, 0, 'templo-tlaloc'));
    g.add(part(box(19, 3, 16), top + 14, paint.marble, -12, 0, 'corona-tlaloc'));
    g.add(part(box(17, 14, 14), top, paint.volcanic, 12, 0, 'templo-huitzilopochtli'));
    g.add(part(box(19, 3, 16), top + 14, paint.stone, 12, 0, 'corona-huitzilopochtli'));
  },
  // Campanarios abiertos, con cornisas y remates de piedra.
  'zocalo-catedral': (g) => {
    g.add(part(box(120, 30, 54), 0, paint.stone, 0, 0, 'nave'));
    for (const x of [-38, 38]) {
      g.add(part(box(19, 19, 19), 30, paint.stone, x, 18, 'torre'));
      g.add(part(box(22, 2, 22), 49, paint.concrete, x, 18, 'cornisa'));
      const posts = [-7, 7].flatMap(dx => [-7, 7].map(dz => box(4, 13, 4).translate(dx, 0, dz)));
      g.add(part(mergeGeometries(posts)!, 51, paint.stone, x, 18, 'campanario'));
      g.add(part(cyl(2, 4, 7, 12), 57, paint.bronze, x, 18, 'campana'));
      g.add(part(box(20, 2, 20), 64, paint.stone, x, 18, 'cornisa-alta'));
      g.add(part(dome(9).scale(1, 1.25, 1), 66, paint.concrete, x, 18, 'remate'));
      g.add(part(cyl(1, 2, 4, 8), 77, paint.concrete, x, 18, 'pinaculo'));
    }
    g.add(part(cyl(14, 16, 16), 30, paint.stone, 0, -6, 'tambor'));
    g.add(part(dome(15), 46, paint.concrete, 0, -6, 'cupula'));
  },
  // Cuerpo con dos alas bajas y la cúpula central.
  'bellas-artes': (g) => {
    g.add(part(box(70, 26, 70), 0, paint.marble, 0, 0, 'cuerpo'));
    g.add(part(box(44, 16, 60), 0, paint.stone, -57, 0, 'ala-oeste'));
    g.add(part(box(44, 16, 60), 0, paint.stone, 57, 0, 'ala-este'));
    g.add(part(box(75, 2, 75), 26, paint.concrete, 0, 0, 'cornisa'));
    const columns = [-24, -12, 0, 12, 24].map(x => cyl(2, 2.2, 21, 10).translate(x, 0, 0));
    g.add(part(mergeGeometries(columns)!, 0, paint.marble, 0, 37, 'portico'));
    g.add(part(box(60, 5, 10), 21, paint.marble, 0, 37, 'fronton'));
    g.add(part(cyl(22, 26, 12), 28, paint.marble, 0, 0, 'tambor'));
    g.add(part(dome(22), 40, paint.ochre, 0, 0, 'cupula'));
    g.add(part(cyl(2, 3, 7, 8), 61.8, paint.bronze, 0, 0, 'linterna'));
  },
  // Prisma esbelto escalonado con antena.
  'torre-latino': (g) => {
    g.add(part(box(40, 9, 40), 0, paint.concrete, 0, 0, 'zocalo'));
    const slabs: BoxGeometry[] = [];
    let y = 9;
    const floor = 3.4;
    for (const [i, [width, floors]] of [[34, 12], [27, 24], [19, 8]].entries()) {
      g.add(part(box(width, floor * floors, width), y, paint.glass, 0, 0, `prisma-${i + 1}`));
      for (let j = 0; j < floors; j++) {
        y += floor;
        slabs.push(box(width + 0.9, 0.52, width + 0.9).translate(0, y - 0.26, 0));
      }
    }
    g.add(part(mergeGeometries(slabs)!, 9 + floor - 0.52, paint.concrete, 0, 0, 'entrepisos'));
    g.add(part(cyl(0.38, 1.25, 23.4, 8), y, paint.metal, 0, 0, 'antena'));
  },
  // Cuatro pilares unidos por cuatro arcos y la cúpula encima.
  'monumento-revolucion': (g) => {
    g.add(part(box(76, 5, 76), 0, paint.concrete, 0, 0, 'plataforma'));
    for (const [x, z] of [[-24, -24], [24, -24], [-24, 24], [24, 24]]) g.add(part(box(12, 48, 12), 5, paint.stone, x, z, 'pilar'));
    g.add(part(arch(), 29, paint.stone, 0, -24, 'arco-norte'));
    g.add(part(arch(), 29, paint.stone, 0, 24, 'arco-sur'));
    g.add(part(arch().rotateY(Math.PI / 2), 29, paint.stone, -24, 0, 'arco-oeste'));
    g.add(part(arch().rotateY(Math.PI / 2), 29, paint.stone, 24, 0, 'arco-este'));
    g.add(part(cyl(22, 28, 8), 53, paint.stone, 0, 0, 'tambor'));
    g.add(part(dome(22).scale(1, 0.85, 1), 61, paint.copper, 0, 0, 'cupula'));
    g.add(part(cyl(2.5, 3.5, 6, 12), 79.4, paint.bronze, 0, 0, 'linternilla'));
  },
  // Columna con la Victoria alada en lo alto.
  'angel-independencia': (g) => {
    for (let i = 0; i < 4; i++) g.add(part(cyl(20 - 3 * i, 20 - 3 * i, 1.6, 12), 1.6 * i, paint.stone, 0, 0, `base-${i}`));
    g.add(part(box(14, 10, 14), 6.4, paint.stone, 0, 0, 'pedestal'));
    g.add(part(cyl(2.1, 3.4, 46, 20), 16.4, paint.stone, 0, 0, 'columna'));
    g.add(part(cyl(4.4, 2.2, 3, 16), 62.4, paint.bronze, 0, 0, 'capitel'));
    g.add(part(cyl(0.8, 2, 7, 8), 65.4, paint.gold, 0, 0, 'victoria'));
    g.add(part(new SphereGeometry(1.15, 10, 6), 72, paint.gold, 0, 0, 'victoria-cabeza'));
    for (const side of [-1, 1]) {
      const wing = new SphereGeometry(1, 10, 6).scale(4, 1, 0.5).rotateZ(side * 0.62);
      g.add(part(wing, 69.5, paint.gold, side * 3, 0, 'victoria-ala'));
    }
  },
  // El palacio sobre su cerro, con torreón y mirador.
  'castillo-chapultepec': (g) => {
    g.add(part(cyl(60, 78, 36, 14), 0, paint.forest, 0, 0, 'cerro'));
    g.add(part(box(100, 20, 44), 36, paint.stone, 0, 0, 'palacio'));
    g.add(part(box(30, 30, 30), 36, paint.marble, -50, 0, 'ala-poniente'));
    g.add(part(cyl(8, 8, 26, 12), 56, paint.stone, 46, -10, 'torreon'));
    g.add(part(new ConeGeometry(10, 10, 12), 82, paint.copper, 46, -10, 'torreon-techo'));
    g.add(part(box(70, 6, 30), 56, paint.volcanic, 0, 4, 'mirador'));
  },
  // Gran paraguas de concreto sobre un solo fuste, entre dos alas bajas de tezontle.
  'museo-antropologia': (g) => {
    g.add(part(box(110, 4, 90), 0, paint.concrete, 0, 0, 'plataforma'));
    g.add(part(box(34, 22, 90), 4, paint.volcanic, -72, 0, 'ala-poniente'));
    g.add(part(box(34, 22, 90), 4, paint.volcanic, 72, 0, 'ala-oriente'));
    g.add(part(cyl(5, 6, 42, 16), 4, paint.stone, 0, 0, 'fuste'));
    g.add(part(box(88, 4, 70), 46, paint.marble, 0, 0, 'paraguas'));
    g.add(part(box(92, 2, 74), 50, paint.concrete, 0, 0, 'borde-paraguas'));
  },
  // Art déco: arcada de tres arcos y torre-faro sobre el foro.
  'parque-mexico': (g) => {
    g.add(part(box(100, 4, 40), 0, paint.concrete, 0, 0, 'foro'));
    for (const x of [-34, 0, 34]) g.add(part(arch().scale(0.9, 1, 1), 4, paint.stone, x, 0, 'arco'));
    g.add(part(box(100, 5, 14), 28, paint.marble, 0, 0, 'cornisa'));
    g.add(part(box(14, 36, 14), 33, paint.ochre, 0, 0, 'torre'));
    g.add(part(cyl(1, 3, 8, 8), 69, paint.bronze, 0, 0, 'remate'));
  },
  // Pirámide mexica, templo de Santiago y la torre moderna de Tlatelolco.
  'tres-culturas': (g) => {
    for (let i = 0; i < 3; i++) {
      const width = 56 - 10 * i;
      g.add(part(box(width, 7, width), i * 7, paint.volcanic, -34, -10, `basamento-${i + 1}`));
    }
    g.add(part(box(16, 10, 16), 21, paint.stone, -34, -10, 'templo'));
    g.add(part(box(60, 22, 26), 0, paint.stone, 14, 30, 'iglesia'));
    g.add(part(box(10, 14, 10), 22, paint.concrete, 14, 30, 'campanario'));
    g.add(part(box(20, 62, 20), 0, paint.glass, 42, -14, 'torre'));
    g.add(part(box(22, 2, 22), 62, paint.concrete, 42, -14, 'cornisa-alta'));
  },
  // Doce columnas en semicírculo con la estatua de Juárez al centro.
  'hemiciclo-juarez': (g) => {
    const R = 30;
    const COLS = 12;
    for (let i = 0; i < COLS; i++) {
      const a = (Math.PI * i) / (COLS - 1);
      g.add(part(cyl(2, 2.3, 34, 12), 4, paint.marble, R * Math.cos(a), R * Math.sin(a), `columna-${i + 1}`));
    }
    g.add(part(new CylinderGeometry(R + 3, R + 3, 4, 28, 1, false, -Math.PI / 2, Math.PI), 0, paint.stone, 0, 0, 'basamento'));
    g.add(part(new CylinderGeometry(R + 3, R + 3, 5, 28, 1, false, -Math.PI / 2, Math.PI), 38, paint.marble, 0, 0, 'entablamento'));
    g.add(part(box(14, 18, 10), 4, paint.stone, 0, 14, 'pedestal'));
    g.add(part(cyl(2.5, 4, 26, 10), 22, paint.concrete, 0, 14, 'estatua'));
  },
  // Pieza distintiva: plataforma octagonal, cúpula, aguja y orbe.
  'la-utopia': (g) => {
    g.add(part(cyl(34, 38, 12, 8), 0, paint.marble, 0, 0, 'plataforma'));
    // Dorada y no verde cobre: en la Alameda se confundía con las copas de los árboles.
    g.add(part(dome(28), 12, paint.gold, 0, 0, 'cupula'));
    g.add(part(cyl(0.8, 2, 22, 8), 39.9, paint.metal, 0, 0, 'aguja'));
    g.add(part(new SphereGeometry(2.5, 14, 10), 61.9, paint.bronze, 0, 0, 'orbe'));
  },
};

/** Modelo procedural de un hito, con la base en y = 0. Genérico si el id no se conoce. */
export function buildProcedural(id: string): Group {
  const g = new Group();
  g.name = `procedural:${id}`;
  (BUILDERS[id] ?? ((grp: Group) => grp.add(part(box(50, 50, 50), 0, CLAY_COLOR, 0, 0, 'cuerpo'))))(g);
  return g;
}
