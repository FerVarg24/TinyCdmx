import { describe, expect, it } from 'vitest';
import { Object3D, PerspectiveCamera, Vector3 } from 'three';
import { createBus } from '../core/events';
import { LANDMARKS } from '../data/landmarks';
import type { AppEvent } from '../contracts';
import { ISLAND_CENTER, ISLAND_RADIUS } from '../scene/city';
import { FakeHands, handAt } from '../input/fake-hands';
import { createGestureMachine } from '../input/gestures';
import { createRig, landmarkPosition } from './rig';
import { navControl } from './control';

function setup() {
  const bus = createBus();
  const camera = new PerspectiveCamera(40, 16 / 9);
  const island = new Object3D();
  const rig = createRig({ camera, bus, landmarks: LANDMARKS, idleTourSeconds: 10, island: () => island });
  const seen: AppEvent[] = [];
  for (const t of ['focus', 'unfocus'] as const) bus.on(t, (e) => seen.push(e));
  return { bus, camera, island, rig, seen };
}
const run = (rig: { update(dt: number): void }, secs: number) => {
  for (let t = 0; t < secs; t += 0.1) rig.update(0.1);
};

describe('nav controls', () => {
  it('closed_fist_drag_rotates_island_within_safe_tilt', () => {
    const { rig, island } = setup();
    rig.drag(Math.PI * 2, 5);
    run(rig, 0.2);
    expect(island.rotation.y).toBeGreaterThan(Math.PI * 1.9);
    expect(rig.tilt).toBeLessThanOrEqual(0.45);
    rig.drag(0, -50);
    expect(rig.tilt).toBeGreaterThanOrEqual(-0.2);
    // al soltar, la inercia sigue girando y se amortigua
    rig.drag(0.1, 0);
    rig.release();
    const before = island.rotation.y;
    run(rig, 0.5);
    const after = island.rotation.y;
    expect(after).toBeGreaterThan(before);
    run(rig, 6);
    expect(island.rotation.y - after).toBeLessThan(0.5);
  });

  it('pan_is_clamped_to_island_radius', () => {
    const { rig } = setup();
    rig.pan(99999, -99999);
    expect(Math.hypot(rig.panOffset.x, rig.panOffset.z)).toBeLessThanOrEqual(ISLAND_RADIUS + 1e-6);
    expect(Math.hypot(rig.panOffset.x, rig.panOffset.z)).toBeGreaterThan(ISLAND_RADIUS * 0.9);
  });

  it('two_hand_spread_zooms_and_soft_snaps_to_landmark', () => {
    const { bus, camera, rig, seen } = setup();
    run(rig, 1);
    const far = rig.distance;
    const machine = createGestureMachine((e) => bus.emit(e), {}, navControl);
    const hands = new FakeHands();
    hands.onFrame((a, t, b) => machine.update(a, t, b));
    // dos manos que se abren desde 0.2 hasta 0.9 de separación
    for (let i = 0; i <= 14; i++) {
      const gap = 0.2 + i * 0.05;
      hands.push(handAt(0.5 - gap / 2), i * 33, handAt(0.5 + gap / 2));
      rig.update(0.033);
    }
    run(rig, 4);
    expect(rig.zoomLevel).toBeGreaterThan(0.6);
    expect(rig.distance).toBeLessThan(far * 0.5);
    expect(rig.state).toBe('focused');
    expect(seen.filter((e) => e.type === 'focus')).toHaveLength(1);
    // cerrar las manos aleja y emite unfocus
    for (let i = 0; i <= 20; i++) {
      const gap = 0.9 - i * 0.04;
      hands.push(handAt(0.5 - gap / 2), 1000 + i * 33, handAt(0.5 + gap / 2));
      rig.update(0.033);
    }
    run(rig, 4);
    expect(seen.at(-1)).toEqual({ type: 'unfocus' });
    expect(rig.state).not.toBe('focused');
    expect(camera.position.length()).toBeGreaterThan(0);
  });

  it('select_landmark_moves_camera_to_index', () => {
    const { bus, camera, rig } = setup();
    bus.emit({ type: 'select-landmark', index: 3 });
    expect(rig.index).toBe(3);
    expect(rig.state).toBe('snapped');
    run(rig, 8);
    const target = landmarkPosition(LANDMARKS[3]).sub(new Vector3(ISLAND_CENTER.x, 0, ISLAND_CENTER.z));
    const dir = camera.getWorldDirection(target.clone().set(0, 0, 0));
    expect(dir.length()).toBeGreaterThan(0.99);
    // la cámara apunta hacia el hito 3: desde su posición el hito queda casi centrado
    const to = target.clone().sub(camera.position).normalize();
    expect(to.dot(dir)).toBeGreaterThan(0.95);
    bus.emit({ type: 'select-landmark', index: 99 });
    expect(rig.index).toBe(99 % LANDMARKS.length);
  });
});
