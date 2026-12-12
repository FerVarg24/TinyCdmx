import { BufferAttribute, BufferGeometry, Mesh, MeshBasicMaterial } from 'three';
import type { Road } from '../../contracts';

export const AVENUES_NAME = 'avenues';
const MAJOR = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'busway', 'corridor']);
const WIDTH = 7;
const HEIGHT = 0.25;

/** Cinta plana por cada tramo de las vías principales; el mundo usa z = -y como el resto de la escena. */
export function createAvenues(roads: Road[], color: string): Mesh<BufferGeometry, MeshBasicMaterial> {
  const pos: number[] = [];
  const idx: number[] = [];
  for (const r of roads) {
    if (!MAJOR.has(r.highway)) continue;
    for (let i = 1; i < r.polyline.length; i++) {
      const [x0, y0] = r.polyline[i - 1];
      const [x1, y1] = r.polyline[i];
      const len = Math.hypot(x1 - x0, y1 - y0);
      if (len === 0) continue;
      const nx = (-(y1 - y0) / len) * (WIDTH / 2);
      const ny = ((x1 - x0) / len) * (WIDTH / 2);
      const base = pos.length / 3;
      pos.push(x0 + nx, HEIGHT, -(y0 + ny), x0 - nx, HEIGHT, -(y0 - ny), x1 + nx, HEIGHT, -(y1 + ny), x1 - nx, HEIGHT, -(y1 - ny));
      idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setIndex(idx);
  const mesh = new Mesh(geo, new MeshBasicMaterial({ color, toneMapped: false, side: 2 }));
  mesh.name = AVENUES_NAME;
  mesh.frustumCulled = false;
  return mesh;
}
