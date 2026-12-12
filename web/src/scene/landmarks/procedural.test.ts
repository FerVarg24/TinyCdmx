import { describe, expect, it } from 'vitest';
import { Box3, BufferGeometry, Color, RingGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, SRGBColorSpace } from 'three';
import { LANDMARKS } from '../../data/landmarks';
import { buildLandmarkGroup, type GlbLoader } from './index';
import { buildProcedural } from './procedural';
import { projectLonLat } from './index';

const failing: GlbLoader = { loadAsync: () => Promise.reject(new Error('404')) };

const meshesOf = (g: Group): Mesh[] => {
  const out: Mesh[] = [];
  g.traverse((o) => {
    if ((o as Mesh).isMesh) out.push(o as Mesh);
  });
  return out;
};
const count = (g: Group, prefix: string): number => meshesOf(g).filter((m) => m.name.startsWith(prefix)).length;
const box = (g: Object3D): Box3 => new Box3().setFromObject(g);

/** Altura máxima de un edificio vecino típico (apartments/religious = 18 m) por 2.5. */
const MIN_HEIGHT = 45;
const MIN_SPAN = 30;

describe('hitos procedurales', () => {
  it('each_procedural_has_recognizable_parts', () => {
    const templo = buildProcedural('templo-mayor');
    expect(count(templo, 'nivel')).toBeGreaterThanOrEqual(4);
    expect(count(templo, 'templo')).toBe(2);

    const catedral = buildProcedural('zocalo-catedral');
    expect(count(catedral, 'torre')).toBe(2);
    expect(count(catedral, 'cupula')).toBe(1);

    const bellas = buildProcedural('bellas-artes');
    expect(count(bellas, 'cupula')).toBe(1);
    expect(count(bellas, 'ala')).toBeGreaterThanOrEqual(2);

    const latino = buildProcedural('torre-latino');
    expect(count(latino, 'antena')).toBe(1);
    const lb = box(latino);
    expect((lb.max.y - lb.min.y) / Math.max(lb.max.x - lb.min.x, lb.max.z - lb.min.z)).toBeGreaterThanOrEqual(3);

    const monumento = buildProcedural('monumento-revolucion');
    expect(count(monumento, 'pilar')).toBe(4);
    expect(count(monumento, 'arco')).toBe(4);
    expect(count(monumento, 'cupula')).toBe(1);

    const angel = buildProcedural('angel-independencia');
    expect(count(angel, 'columna')).toBe(1);
    expect(count(angel, 'victoria')).toBeGreaterThanOrEqual(1);

    const castillo = buildProcedural('castillo-chapultepec');
    expect(count(castillo, 'cerro')).toBe(1);
    expect(count(castillo, 'torreon')).toBeGreaterThanOrEqual(1);
    const cerro = box(castillo.getObjectByName('cerro') as Mesh);
    const cuerpo = box(castillo.getObjectByName('palacio') as Mesh);
    expect(cuerpo.min.y).toBeGreaterThanOrEqual(cerro.max.y - 0.01);
    expect(cerro.max.x - cerro.min.x).toBeGreaterThan(cuerpo.max.x - cuerpo.min.x);

    const utopia = buildProcedural('la-utopia');
    expect(count(utopia, 'cupula')).toBe(1);
    expect(count(utopia, 'aguja')).toBe(1);
    expect(count(utopia, 'orbe')).toBe(1);
  });

  it('procedural_builds_model_for_each_new_landmark', () => {
    const antropologia = buildProcedural('museo-antropologia');
    expect(count(antropologia, 'paraguas')).toBe(1);
    expect(count(antropologia, 'ala')).toBeGreaterThanOrEqual(2);
    const parque = buildProcedural('parque-mexico');
    expect(count(parque, 'arco')).toBeGreaterThanOrEqual(3);
    expect(count(parque, 'torre')).toBe(1);
    const culturas = buildProcedural('tres-culturas');
    expect(count(culturas, 'templo')).toBe(1);
    expect(count(culturas, 'torre')).toBe(1);
    expect(count(culturas, 'iglesia')).toBe(1);
    const hemiciclo = buildProcedural('hemiciclo-juarez');
    expect(count(hemiciclo, 'columna')).toBe(12);
    expect(count(hemiciclo, 'estatua')).toBe(1);
    for (const id of ['museo-antropologia', 'parque-mexico', 'tres-culturas', 'hemiciclo-juarez']) {
      expect(buildProcedural(id).getObjectByName('cuerpo'), id).toBeUndefined();
    }
  });

  it('landmark_materials_use_muted_architectural_finishes', () => {
    for (const l of LANDMARKS) {
      const used = new Set<string>();
      let maxSaturation = 0;
      let lightest = 0;
      for (const m of meshesOf(buildProcedural(l.id))) {
        const mat = m.material as MeshStandardMaterial;
        expect(mat.isMeshStandardMaterial, `${l.id} ${m.name}`).toBe(true);
        expect(mat.roughness).toBeGreaterThanOrEqual(0.85);
        expect(mat.metalness).toBe(0);
        expect(m.name, `${l.id}: pieza sin nombre`).not.toBe('');
        const hsl = { h: 0, s: 0, l: 0 };
        mat.color.getHSL(hsl, SRGBColorSpace);
        maxSaturation = Math.max(maxSaturation, hsl.s);
        lightest = Math.max(lightest, hsl.l);
        used.add(mat.color.getHexString());
      }
      expect(used.size, `${l.id} monocromo`).toBeGreaterThanOrEqual(2);
      expect(maxSaturation, l.id).toBeLessThan(0.6);
      expect(lightest, l.id).toBeGreaterThan(0.7);
    }
    const finish = (id: string, part: string) =>
      (buildProcedural(id).getObjectByName(part) as Mesh<BufferGeometry, MeshStandardMaterial>).material.color.getHexString();
    expect(finish('monumento-revolucion', 'cupula')).toBe('5e857a');
    expect(finish('bellas-artes', 'cupula')).toBe('c48b3b');
    expect(finish('angel-independencia', 'victoria')).toBe('c9a24b');
    for (let i = 1; i <= 3; i++) expect(finish('torre-latino', `prisma-${i}`)).toBe('5f788a');
    expect(count(buildProcedural('torre-latino'), 'entrepisos')).toBe(1);
    const templo = buildProcedural('templo-mayor');
    expect(count(templo, 'nivel-')).toBe(5);
    expect(count(templo, 'escalon-')).toBe(12);
    const color = (name: string): Color => (templo.getObjectByName(name) as Mesh<BufferGeometry, MeshStandardMaterial>).material.color;
    expect(color('templo-tlaloc').b).toBeGreaterThan(color('templo-tlaloc').r);
    expect(color('templo-huitzilopochtli').r).toBeGreaterThan(color('templo-huitzilopochtli').b);
  });

  it('landmarks_stand_above_neighbor_buildings', () => {
    for (const l of LANDMARKS) {
      const b = box(buildProcedural(l.id));
      expect(b.min.y).toBeCloseTo(0, 3);
      expect(b.max.y, `${l.id} alto`).toBeGreaterThanOrEqual(MIN_HEIGHT);
      expect(Math.max(b.max.x - b.min.x, b.max.z - b.min.z), `${l.id} ancho`).toBeGreaterThanOrEqual(MIN_SPAN);
    }
  });

  it('highlight_ring_is_visible_from_island_view', async () => {
    const root = await buildLandmarkGroup(LANDMARKS, failing);
    for (const l of LANDMARKS) {
      const g = root.getObjectByName(`landmark:${l.id}`) as Group;
      const ring = g.getObjectByName(`ring:${l.id}`) as Mesh;
      const geo = ring.geometry as RingGeometry;
      const model = g.getObjectByName(`procedural:${l.id}`) as Group;
      expect(model.scale.toArray()).toEqual([1.5, 1.5, 1.5]);
      const body = box(model);
      const half = Math.max(-body.min.x, body.max.x, -body.min.z, body.max.z);
      expect(geo).toBeInstanceOf(RingGeometry);
      expect(geo.parameters.outerRadius).toBeCloseTo(Math.max(70, half + 10));
      expect(ring.rotation.x).toBeCloseTo(-Math.PI / 2);
      expect(ring.position.y).toBe(1);
      expect((ring.material as MeshBasicMaterial).depthTest).toBe(false);
      expect(ring.renderOrder).toBeGreaterThan(0);
    }
  });
});

describe('hitos y Alameda (TCX-019)', () => {
  it('no_landmark_mesh_inside_alameda_trees', () => {
    // Misma caja de arbolado que vegetation.ts: ningún hito verde debe asomar entre las copas.
    const inAlameda = ([x, y]: [number, number]) => x >= -1400 && x <= -870 && y >= 175 && y <= 520;
    for (const l of LANDMARKS) {
      if (!inAlameda(projectLonLat(l.lon, l.lat))) continue;
      for (const m of meshesOf(buildProcedural(l.id))) {
        const { r, g, b } = (m.material as MeshStandardMaterial).color;
        expect(g > r && g > b, `${l.id}/${m.name} es verde`).toBe(false);
      }
    }
  });
});

