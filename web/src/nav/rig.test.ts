import { describe, expect, it } from 'vitest';
import { Box3, PerspectiveCamera, Vector3 } from 'three';
import { buildLandmarkGroup } from '../scene/landmarks';
import { createBus } from '../core/events';
import { LANDMARKS } from '../data/landmarks';
import type { AppEvent } from '../contracts';
import { ISLAND_CENTER, ISLAND_RADIUS, SLAB_DEPTH } from '../scene/city';
import { FAR_DIST, NEAR_DIST, createRig, landmarkPosition } from './rig';

function setup() {
  const bus = createBus();
  const camera = new PerspectiveCamera();
  const rig = createRig({ camera, bus, landmarks: LANDMARKS, idleTourSeconds: 10 });
  const seen: AppEvent[] = [];
  bus.on('focus', (e) => seen.push(e));
  bus.on('unfocus', (e) => seen.push(e));
  return { bus, rig, seen };
}
const run = (rig: { update(dt: number): void }, secs: number) => {
  for (let t = 0; t < secs; t += 0.1) rig.update(0.1);
};

describe('nav rig', () => {
  it('snaps_to_next_landmark_on_swipe_next', () => {
    const { bus, rig } = setup();
    bus.emit({ type: 'swipe', direction: 'right' });
    expect(rig.index).toBe(1);
    expect(rig.state).toBe('snapped');
    bus.emit({ type: 'swipe', direction: 'left' });
    expect(rig.index).toBe(0);
  });

  it('wraps_from_last_to_first_landmark', () => {
    const { bus, rig } = setup();
    bus.emit({ type: 'swipe', direction: 'left' });
    expect(rig.index).toBe(LANDMARKS.length - 1);
    bus.emit({ type: 'swipe', direction: 'right' });
    expect(rig.index).toBe(0);
  });

  it('hold_open_zooms_and_emits_focus', () => {
    const { bus, rig, seen } = setup();
    bus.emit({ type: 'hold-open' });
    run(rig, 4);
    expect(rig.state).toBe('focused');
    expect(rig.distance).toBeLessThan(NEAR_DIST + 5);
    expect(seen).toEqual([{ type: 'focus', landmarkId: LANDMARKS[0].id }]);
    bus.emit({ type: 'swipe', direction: 'right' });
    expect(seen[1]).toEqual({ type: 'unfocus' });
    run(rig, 6);
    expect(rig.distance).toBeGreaterThan(FAR_DIST - 5);
  });

  it('starts_demo_tour_after_10s_without_hands', () => {
    const { rig } = setup();
    run(rig, 9);
    expect(rig.state).toBe('idle');
    run(rig, 2);
    expect(rig.state).toBe('tour');
    run(rig, 7);
    expect(rig.index).toBeGreaterThan(0);
  });

  it('hand_detected_stops_demo_tour', () => {
    const { bus, rig } = setup();
    run(rig, 11);
    expect(rig.state).toBe('tour');
    bus.emit({ type: 'hand-detected' });
    expect(rig.state).toBe('snapped');
    const i = rig.index;
    run(rig, 20);
    expect(rig.index).toBe(i);
  });
});

/** Mayor |NDC| de la silueta de la isla (borde a nivel de suelo, base y techos altos). */
function worstNdc(camera: PerspectiveCamera): number {
  camera.updateMatrixWorld(true);
  camera.updateProjectionMatrix();
  let worst = 0;
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * Math.PI * 2;
    for (const y of [-SLAB_DEPTH, 0, 250]) {
      const p = new Vector3(Math.cos(a) * ISLAND_RADIUS, y, Math.sin(a) * ISLAND_RADIUS).project(camera);
      worst = Math.max(worst, Math.abs(p.x), Math.abs(p.y));
    }
  }
  return worst;
}
const MAX_NDC = 1 - 2 * 0.05;

function expectLandmarkView(camera: PerspectiveCamera, index: number, distance: number) {
  expect(distance).toBeCloseTo(1400, 0);
  const target = landmarkPosition(LANDMARKS[index]);
  target.x -= ISLAND_CENTER.x;
  target.z -= ISLAND_CENTER.z;
  camera.updateMatrixWorld(true);
  const ndc = target.project(camera);
  expect(ndc.x).toBeCloseTo(0, 3);
  expect(ndc.y).toBeCloseTo(0, 3);
}

/** Como `setup`, con la cámara real de main.ts (45°, 16:9). */
function setupWide() {
  const bus = createBus();
  const camera = new PerspectiveCamera(45, 16 / 9, 1, 100000);
  const rig = createRig({ camera, bus, landmarks: LANDMARKS, idleTourSeconds: 10 });
  const seen: AppEvent[] = [];
  bus.on('focus', (e) => seen.push(e));
  bus.on('unfocus', (e) => seen.push(e));
  return { bus, rig, seen, camera };
}

describe('nav rig · isla completa', () => {
  it('fits_each_scaled_landmark_during_rotation_including_the_tower_antenna', async () => {
    const models = await buildLandmarkGroup(LANDMARKS, { loadAsync: async () => { throw Error('sin GLB'); } });
    models.updateMatrixWorld(true);
    const camera = new PerspectiveCamera(45, 16 / 9, 1, 100000);
    const bus = createBus();
    let yaw = 0;
    const rig = createRig({
      camera, bus, landmarks: LANDMARKS, idleTourSeconds: 10, islandYaw: () => yaw,
      landmarkBounds: id => models.getObjectByName(`landmark:${id}`)?.userData.bounds,
    });
    for (const landmark of LANDMARKS) {
      bus.emit({ type: 'hold-open' });
      run(rig, 5);
      const body = models.getObjectByName(`procedural:${landmark.id}`)!;
      const bounds = new Box3().setFromObject(body);
      const center = landmarkPosition(landmark);
      const height = bounds.max.y - bounds.min.y;
      expect(rig.distance).toBeGreaterThanOrEqual(260 - 0.01);
      if (landmark.id === 'torre-latino') {
        expect(rig.distance).toBeGreaterThan(380);
        expect(rig.distance).toBeLessThan(421);
      }
      const axis = new Vector3(0, 1, 0);
      for (let i = 0; i < 12; i++) {
        yaw += Math.PI / 6;
        rig.update(0.1);
        camera.updateMatrixWorld(true);
        const project = (p: Vector3) => p.sub(new Vector3(ISLAND_CENTER.x, 0, ISLAND_CENTER.z))
          .applyAxisAngle(axis, yaw).project(camera);
        const target = center.clone().setY(height * 0.45)
          .sub(new Vector3(ISLAND_CENTER.x, 0, ISLAND_CENTER.z)).applyAxisAngle(axis, yaw);
        const axisError = target.sub(camera.position).normalize().distanceTo(camera.getWorldDirection(new Vector3()));
        expect(axisError, landmark.id).toBeLessThan(0.001);
        for (const x of [bounds.min.x, bounds.max.x]) for (const y of [bounds.min.y, bounds.max.y])
          for (const z of [bounds.min.z, bounds.max.z]) {
            const p = project(new Vector3(x, y, z));
            expect(Math.max(Math.abs(p.x), Math.abs(p.y)), landmark.id).toBeLessThan(0.95);
            // El primer 30 % de pantalla queda libre para la ficha.
            expect(p.y, landmark.id).toBeLessThan(0.401);
          }
      }
      bus.emit({ type: 'swipe', direction: 'right' });
    }
  });

  it('idle_camera_frames_whole_island_with_black_margin', () => {
    const { rig, camera } = setupWide();
    run(rig, 3);
    expect(rig.state).toBe('idle');
    const worst = worstNdc(camera);
    expect(worst).toBeLessThanOrEqual(MAX_NDC);
    // Y no se aleja de más: la isla ocupa la mayor parte del cuadro.
    expect(worst).toBeGreaterThan(0.6);
  });

  it('tour_centers_each_landmark', () => {
    const { rig, camera } = setupWide();
    run(rig, 14);
    expect(rig.state).toBe('tour');
    for (let i = 0; i < 5; i++) {
      expectLandmarkView(camera, rig.index, rig.distance);
      run(rig, 6);
    }
    expect(rig.index).toBeGreaterThan(0);
  });

  it('unfocus_returns_camera_to_snapped_landmark', () => {
    const { bus, rig, camera, seen } = setupWide();
    run(rig, 3);
    bus.emit({ type: 'hold-open' });
    run(rig, 4);
    expect(rig.distance).toBeCloseTo(260, 0);
    bus.emit({ type: 'swipe', direction: 'right' });
    expect(seen[1]).toEqual({ type: 'unfocus' });
    run(rig, 8);
    expect(rig.state).toBe('snapped');
    expectLandmarkView(camera, rig.index, rig.distance);
  });
});
