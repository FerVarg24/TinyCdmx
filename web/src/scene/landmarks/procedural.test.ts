import { describe, expect, it } from 'vitest';
import { Box3, Color, CylinderGeometry, Group, Mesh, MeshStandardMaterial, Object3D, SRGBColorSpace } from 'three';
import { LANDMARKS } from '../../data/landmarks';
import { ATARDECER } from '../../theme/palette';
import { buildLandmarkGroup, type GlbLoader } from './index';
import { buildProcedural } from './procedural';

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

  it('landmark_materials_use_clay_palette', () => {
    const allowed = new Set(Object.values(ATARDECER.building).map((c) => new Color(c).getHexString()));
    for (const l of LANDMARKS) {
      const used = new Set<string>();
      for (const m of meshesOf(buildProcedural(l.id))) {
        const mat = m.material as MeshStandardMaterial;
        expect(mat.isMeshStandardMaterial, `${l.id} ${m.name}`).toBe(true);
        expect(allowed.has(mat.color.getHexString()), `${l.id} ${m.name} fuera de paleta`).toBe(true);
        expect(mat.roughness).toBeGreaterThanOrEqual(0.85);
        expect(mat.metalness).toBe(0);
        expect(m.name, `${l.id}: pieza sin nombre`).not.toBe('');
        const hsl = { h: 0, s: 0, l: 0 };
        mat.color.getHSL(hsl, SRGBColorSpace);
        expect(hsl.s).toBeLessThanOrEqual(0.6); // nada de rojo saturado
        used.add(mat.color.getHexString());
      }
      expect(used.size, `${l.id} monocromo`).toBeGreaterThanOrEqual(2);
    }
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
      const geo = ring.geometry as CylinderGeometry;
      const body = box(g.getObjectByName(`procedural:${l.id}`) as Group);
      const half = Math.max(-body.min.x, body.max.x, -body.min.z, body.max.z);
      // El anillo rodea la base (si no, el cerro o el basamento lo tapan) y tiene altura legible.
      expect(geo.parameters.radiusTop, `${l.id} radio`).toBeGreaterThanOrEqual(half + 6);
      expect(geo.parameters.height, `${l.id} alto del anillo`).toBeGreaterThanOrEqual(3);
      expect(ring.position.y).toBeGreaterThanOrEqual(geo.parameters.height / 2 - 0.01);
    }
  });
});
