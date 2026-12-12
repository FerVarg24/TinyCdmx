import { describe, expect, it } from 'vitest';
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, Scene } from 'three';
import type { AppContext, AppEvent, Landmark } from '../../contracts';
import { createBus } from '../../core/events';
import { LANDMARKS } from '../../data/landmarks';
import { ISLAND_CENTER, ISLAND_RADIUS } from '../city';
import { buildProcedural } from './procedural';
import { CLAY_COLOR, buildLandmarkGroup, init, projectLonLat, type GlbLoader } from './index';

const byId = (id: string): Landmark => LANDMARKS.find((l) => l.id === id) as Landmark;

const meshIn = (root: Group): Mesh[] => {
  const out: Mesh[] = [];
  root.traverse((o) => {
    if ((o as Mesh).isMesh) out.push(o as Mesh);
  });
  return out;
};

const makeCtx = () => {
  const scene = new Scene();
  const camera = new PerspectiveCamera(40, 16 / 9, 1, 8000);
  const bus = createBus();
  const ctx = { scene, camera, bus, landmarks: LANDMARKS } as unknown as AppContext;
  return { scene, camera, bus, ctx };
};

const failing: GlbLoader = { loadAsync: () => Promise.reject(new Error('404')) };

describe('hitos', () => {
  it('places_each_landmark_at_its_projected_coordinate', async () => {
    const root = await buildLandmarkGroup(LANDMARKS, failing);
    expect(root.children).toHaveLength(LANDMARKS.length);
    for (const l of LANDMARKS) {
      const g = root.getObjectByName(`landmark:${l.id}`) as Group;
      expect(g).toBeDefined();
      const [x, y] = projectLonLat(l.lon, l.lat);
      expect(g.position.x).toBeCloseTo(x, 3);
      expect(g.position.z).toBeCloseTo(-y, 3);
      expect(g.position.y).toBe(0);
    }
    // La Catedral se conserva en su sitio y los dos hitos exteriores se separan al oeste.
    const cat = root.getObjectByName('landmark:zocalo-catedral') as Group;
    expect(Math.hypot(cat.position.x, cat.position.z)).toBeLessThan(250);
    const angel = root.getObjectByName('landmark:angel-independencia') as Group;
    const castle = root.getObjectByName('landmark:castillo-chapultepec') as Group;
    expect(angel.position.x).toBeLessThan(ISLAND_CENTER.x - 1000);
    expect(castle.position.x).toBeLessThan(angel.position.x);
    expect(angel.position.distanceTo(castle.position)).toBeGreaterThan(200);
    for (const { position } of [angel, castle]) {
      expect(Math.hypot(position.x - ISLAND_CENTER.x, position.z - ISLAND_CENTER.z)).toBeLessThan(ISLAND_RADIUS - 150);
    }
  });

  it('loads_glb_and_overrides_material_with_clay', async () => {
    const asked: string[] = [];
    const loader: GlbLoader = {
      loadAsync: async (url) => {
        asked.push(url);
        const scene = new Group();
        scene.add(new Mesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial({ color: '#ff00ff' })));
        scene.add(new Mesh(new BoxGeometry(1, 2, 1), new MeshStandardMaterial({ color: '#00ff00' })));
        return { scene };
      },
    };
    const root = await buildLandmarkGroup([byId('templo-mayor')], loader);
    expect(asked).toEqual(['/models/landmarks/templo-mayor.glb']);
    const meshes = meshIn(root).filter((m) => !m.name.startsWith('ring:'));
    expect(meshes).toHaveLength(2);
    for (const m of meshes) {
      const mat = m.material as MeshStandardMaterial;
      expect(mat.isMeshStandardMaterial).toBe(true);
      expect(mat.color.getHexString()).toBe(CLAY_COLOR.replace('#', ''));
      expect(mat.roughness).toBeGreaterThan(0.8);
      expect(mat.metalness).toBe(0);
    }
  });

  it('falls_back_to_procedural_when_glb_missing', async () => {
    const root = await buildLandmarkGroup([byId('bellas-artes')], failing);
    const g = root.getObjectByName('landmark:bellas-artes') as Group;
    expect(meshIn(g).length).toBeGreaterThan(2);
    expect(g.userData.source).toBe('procedural');
    for (const l of LANDMARKS) {
      expect(meshIn(buildProcedural(l.id) as Group).length).toBeGreaterThan(0);
    }
  });

  it('lights_ring_of_nearest_landmark_on_hand_detected', async () => {
    const { scene, camera, bus, ctx } = makeCtx();
    // Cámara cenital sobre la Torre Latino: mira al suelo justo encima de ella.
    const [tx, ty] = projectLonLat(byId('torre-latino').lon, byId('torre-latino').lat);
    camera.position.set(tx, 1500, -ty + 0.001);
    camera.lookAt(tx, 0, -ty);
    camera.updateMatrixWorld(true);
    await init(ctx, failing);
    const ring = (id: string) => scene.getObjectByName(`ring:${id}`) as Mesh;
    expect(ring('torre-latino')).toBeDefined();
    expect(LANDMARKS.every((l) => ring(l.id).visible === false)).toBe(true);

    bus.emit({ type: 'hand-detected' } as AppEvent);
    expect(ring('torre-latino').visible).toBe(true);
    expect(LANDMARKS.filter((l) => ring(l.id).visible)).toHaveLength(1);

    bus.emit({ type: 'focus', landmarkId: 'angel-independencia' });
    expect(ring('angel-independencia').visible).toBe(true);
    expect(ring('torre-latino').visible).toBe(false);

    bus.emit({ type: 'unfocus' });
    expect(LANDMARKS.filter((l) => ring(l.id).visible)).toHaveLength(0);
  });

  it('beam_appears_on_focus_and_hides_on_unfocus', async () => {
    const { scene, bus, ctx } = makeCtx();
    await init(ctx, failing);
    const beam = (id: string) => scene.getObjectByName(`beam:${id}`) as Mesh;
    expect(beam('torre-latino')).toBeDefined();
    expect(LANDMARKS.every((l) => beam(l.id).visible === false)).toBe(true);
    bus.emit({ type: 'focus', landmarkId: 'torre-latino' });
    expect(beam('torre-latino').visible).toBe(true);
    expect(LANDMARKS.filter((l) => beam(l.id).visible)).toHaveLength(1);
    bus.emit({ type: 'unfocus' });
    expect(LANDMARKS.every((l) => beam(l.id).visible === false)).toBe(true);
  });
});
