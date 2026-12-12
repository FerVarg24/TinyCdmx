import { describe, expect, it } from 'vitest';
import { Object3D, PerspectiveCamera } from 'three';
import { createBus } from '../core/events';
import { LANDMARKS } from '../data/landmarks';
import { ISLAND_RADIUS } from '../scene/city';
import { TILT_RANGE, createRig } from './rig';

function setup() {
  const bus = createBus();
  const camera = new PerspectiveCamera(40, 16 / 9);
  const island = new Object3D();
  const rig = createRig({
    camera,
    bus,
    landmarks: LANDMARKS,
    idleTourSeconds: 10,
    island: () => island,
    islandYaw: () => island.rotation.y,
  });
  return { rig, camera, island };
}

describe('nav grab', () => {
  it('drag_rotation_is_continuous_across_180_degrees', () => {
    const { rig, camera, island } = setup();
    rig.zoom(0.35);
    for (let i = 0; i < 400; i++) rig.update(1 / 60);
    // El imán se libera con suavidad al agarrar; luego la cámara debe quedarse quieta.
    for (let i = 0; i < 240; i++) {
      rig.drag(0, 0);
      rig.update(1 / 60);
    }
    const step = 0.1;
    let prevYaw = island.rotation.y;
    let prev = camera.position.clone();
    let worst = 0;
    for (let i = 0; i < 60; i++) {
      rig.drag(step, 0);
      rig.update(1 / 60);
      // La isla sigue a la mano 1:1, sin saltos al pasar por ±π.
      expect(island.rotation.y - prevYaw).toBeCloseTo(step, 6);
      prevYaw = island.rotation.y;
      worst = Math.max(worst, camera.position.distanceTo(prev));
      prev = camera.position.clone();
    }
    expect(island.rotation.y).toBeGreaterThan(Math.PI * 1.5);
    // El imán no arrastra la cámara mientras se agarra.
    expect(worst).toBeLessThan(1);
  });

  it('magnet_is_suspended_while_grabbing', () => {
    const { rig, camera } = setup();
    rig.zoom(0.4);
    rig.drag(0, 0);
    for (let i = 0; i < 120; i++) {
      rig.drag(0, 0);
      rig.update(1 / 60);
    }
    // Sin pan ni imán la mirada queda en el centro: la cámara no se desplaza en x.
    expect(Math.abs(camera.position.x)).toBeLessThan(1);
  });

  it('tilt_limit_eases_instead_of_hard_stop', () => {
    const { rig } = setup();
    const steps: number[] = [];
    let last = rig.tilt;
    for (let i = 0; i < 40; i++) {
      rig.drag(0, 0.03);
      steps.push(rig.tilt - last);
      last = rig.tilt;
    }
    expect(rig.tilt).toBeLessThanOrEqual(TILT_RANGE.max);
    expect(rig.tilt).toBeGreaterThan(TILT_RANGE.max - 0.05);
    // Los pasos se acortan poco a poco (resorte), no se cortan de golpe.
    for (let i = 1; i < steps.length; i++) {
      if (steps[i - 1] > 2e-3) expect(steps[i]).toBeGreaterThan(steps[i - 1] * 0.4);
      expect(steps[i]).toBeLessThanOrEqual(steps[i - 1] + 1e-9);
    }
  });

  it('pan_limit_eases_instead_of_hard_stop', () => {
    const { rig } = setup();
    const steps: number[] = [];
    let last = 0;
    for (let i = 0; i < 40; i++) {
      rig.pan(ISLAND_RADIUS * 0.05, 0);
      const len = Math.hypot(rig.panOffset.x, rig.panOffset.z);
      steps.push(len - last);
      last = len;
    }
    expect(last).toBeLessThanOrEqual(ISLAND_RADIUS);
    expect(last).toBeGreaterThan(ISLAND_RADIUS * 0.9);
    // El primer paso dentro del borde no salta: los pasos se acortan poco a poco.
    for (let i = 1; i < 30; i++) {
      expect(steps[i]).toBeLessThanOrEqual(steps[i - 1] + 1e-9);
      if (steps[i - 1] > 1e-3 * ISLAND_RADIUS) expect(steps[i]).toBeGreaterThan(steps[i - 1] * 0.3);
    }
    rig.pan(100 * ISLAND_RADIUS, 0);
    rig.pan(-100 * ISLAND_RADIUS, 0);
    expect(rig.panOffset.x).toBeLessThan(0);
  });

  it('release_leaves_inertia_that_decays_within_1s', () => {
    const { rig, island } = setup();
    const frame = (): number => {
      const before = island.rotation.y;
      rig.update(1 / 60);
      return (island.rotation.y - before) * 60;
    };
    for (let i = 0; i < 20; i++) {
      rig.drag(0.03, 0);
      rig.update(1 / 60);
    }
    rig.release();
    const v0 = frame();
    expect(v0).toBeGreaterThan(0.3);
    for (let i = 0; i < 58; i++) frame();
    expect(frame()).toBeLessThan(v0 * 0.06);

    // Mano quieta antes de soltar: no hay empujón.
    for (let i = 0; i < 20; i++) {
      rig.drag(0.03, 0);
      rig.update(1 / 60);
    }
    for (let i = 0; i < 60; i++) rig.update(1 / 60);
    rig.release();
    expect(Math.abs(frame())).toBeLessThan(0.1);
  });
});
