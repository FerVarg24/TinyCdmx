import { describe, expect, it } from 'vitest';
import { Box3, Object3D, PerspectiveCamera, Vector3 } from 'three';
import { createBus } from '../core/events';
import { LANDMARKS } from '../data/landmarks';
import { ISLAND_RADIUS } from '../scene/city';
import { TILT_RANGE, createRig } from './rig';

const DT = 1 / 60;

function setup() {
  const bus = createBus();
  const camera = new PerspectiveCamera(40, 16 / 9);
  const island = new Object3D();
  const rig = createRig({ camera, bus, landmarks: LANDMARKS, idleTourSeconds: 1e6, island: () => island, islandYaw: () => island.rotation.y });
  return { rig, camera, island };
}

/** Ruido determinista de media cero (LCG), amplitud `amp`. */
function noise(seed: number) {
  let s = seed;
  return (amp: number): number => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return (s / 0xffffffff - 0.5) * 2 * amp;
  };
}

/** Cambios de signo de velocidad (por componente) entre frames consecutivos con |v| apreciable. */
function signFlips(samples: number[][], eps: number): number {
  let flips = 0;
  for (let c = 0; c < 3; c++) {
    let prev = 0;
    for (let i = 1; i < samples.length; i++) {
      const v = samples[i][c] - samples[i - 1][c];
      if (Math.abs(v) < eps) continue;
      if (prev !== 0 && Math.sign(v) !== prev) flips++;
      prev = Math.sign(v);
    }
  }
  return flips;
}

describe('nav jitter', () => {
  it('camera_does_not_oscillate_against_island_edge', () => {
    const { rig, camera } = setup();
    rig.zoom(0.4);
    rig.pan(10 * ISLAND_RADIUS, 0);
    for (let i = 0; i < 400; i++) rig.update(DT);
    const rnd = noise(7);
    const trace: number[][] = [];
    let [jx, jz, jt] = [0, 0, 0];
    for (let i = 0; i < 600; i++) {
      // Mano casi quieta contra el borde: el ruido empuja adentro y afuera.
      const [px, pz, pt] = [rnd(2.5), rnd(2.5), rnd(0.002)];
      rig.pan(px - jx, pz - jz);
      rig.drag(0, pt - jt);
      [jx, jz, jt] = [px, pz, pt];
      rig.update(DT);
      trace.push(camera.position.toArray());
    }
    expect(signFlips(trace, 1e-3)).toBe(0);
  });

  it('camera_is_still_when_idle_without_input', () => {
    const { rig, camera } = setup();
    rig.update(DT);
    for (let i = 0; i < 600; i++) rig.update(DT);
    const rest = camera.position.clone();
    const trace: number[][] = [];
    for (let i = 0; i < 600; i++) {
      rig.update(DT);
      trace.push(camera.position.toArray());
    }
    expect(camera.position.distanceTo(rest)).toBeLessThan(1e-3);
    expect(signFlips(trace, 1e-5)).toBe(0);
  });

  it('rotate_gesture_noise_is_filtered_by_deadzone', () => {
    const { rig, camera, island } = setup();
    const rnd = noise(11);
    for (let i = 0; i < 600; i++) rig.update(DT);
    const rest = camera.position.clone();
    let [jy, jt] = [0, 0];
    for (let i = 0; i < 600; i++) {
      // Temblor de posición de la muñeca (±0.006 rad de giro, ±0.002 de inclinación); el gesto envía deltas.
      const [py, pt] = [rnd(0.006), rnd(0.002)];
      rig.drag(py - jy, pt - jt);
      [jy, jt] = [py, pt];
      rig.update(DT);
    }
    rig.release();
    for (let i = 0; i < 120; i++) rig.update(DT);
    expect(Math.abs(island.rotation.y)).toBeLessThan(0.02);
    expect(Math.abs(rig.tilt)).toBeLessThan(0.01);
    expect(camera.position.distanceTo(rest)).toBeLessThan(5);
    // Un giro deliberado sí pasa entero.
    for (let i = 0; i < 20; i++) rig.drag(0.05, 0);
    expect(island.rotation.y).toBeCloseTo(1, 1);
  });

  it('limits_are_critically_damped', () => {
    const { rig, camera } = setup();
    rig.zoom(0.4);
    const trace: number[][] = [];
    const pitch: number[][] = [];
    // Entrada constante contra el límite de inclinación y el borde de la isla.
    for (let i = 0; i < 600; i++) {
      rig.drag(0, 0.02);
      rig.pan(60, -60);
      rig.update(DT);
      trace.push(camera.position.toArray());
      pitch.push([rig.tilt, 0, 0]);
    }
    expect(rig.tilt).toBeLessThanOrEqual(TILT_RANGE.max);
    expect(signFlips(trace, 1e-4)).toBe(0);
    // Entrada nula: el reposo contra el límite no rebota.
    const settle: number[][] = [];
    for (let i = 0; i < 600; i++) {
      rig.update(DT);
      settle.push(camera.position.toArray());
    }
    expect(signFlips(settle, 1e-4)).toBe(0);
    expect(signFlips(pitch, 1e-4)).toBe(0);
  });
});

function setupFocus() {
  const bus = createBus();
  const camera = new PerspectiveCamera(45, 16 / 9, 1, 100000);
  const island = new Object3D();
  const rig = createRig({ camera, bus, landmarks: LANDMARKS, idleTourSeconds: 1e6, island: () => island, islandYaw: () => island.rotation.y,
    landmarkBounds: () => new Box3(new Vector3(-20, 0, -20), new Vector3(20, 150, 20)) });
  return { bus, rig, camera, island };
}

/** Rotación por cuadro con un arrastre lento y constante. */
function slowDrag(rig: ReturnType<typeof setup>['rig'], island: Object3D, step: number) {
  const deltas: number[] = [];
  let prev = island.rotation.y;
  for (let i = 0; i < 120; i++) {
    rig.drag(step, 0);
    rig.update(DT);
    deltas.push(island.rotation.y - prev);
    prev = island.rotation.y;
  }
  return deltas;
}

function expectEven(deltas: number[]) {
  const mags = deltas.slice(10).map(Math.abs);
  expect(Math.min(...mags)).toBeGreaterThan(0);
  expect(Math.max(...mags) / Math.min(...mags)).toBeLessThan(3);
}

describe('nav rig · giro continuo', () => {
  it('slow_drag_rotates_island_evenly_in_overview', () => {
    const { rig, island } = setupFocus();
    expectEven(slowDrag(rig, island, 0.005));
  });

  it('slow_drag_rotates_island_evenly_when_focused', () => {
    const { bus, rig, island } = setupFocus();
    bus.emit({ type: 'hold-open' });
    for (let i = 0; i < 300; i++) rig.update(DT);
    expect(rig.state).toBe('focused');
    expectEven(slowDrag(rig, island, 0.005));
  });

  it('focused_camera_orbits_the_landmark_monotonically', () => {
    const { bus, rig, camera, island } = setupFocus();
    bus.emit({ type: 'hold-open' });
    for (let i = 0; i < 300; i++) rig.update(DT);
    const angles: number[] = [];
    for (let i = 0; i < 120; i++) {
      rig.drag(0.005, 0);
      rig.update(DT);
      // Ángulo de la cámara respecto a la isla: dirección cámara→mirada en el marco de la isla.
      const dir = camera.getWorldDirection(new Vector3()).applyAxisAngle(new Vector3(0, 1, 0), -island.rotation.y);
      angles.push(Math.atan2(dir.x, dir.z));
    }
    const steps = angles.slice(10).map((a, i, all) => (i ? a - all[i - 1] : 0)).slice(1);
    const sign = Math.sign(steps[0]);
    expect(sign).not.toBe(0);
    for (const s of steps) expect(Math.sign(s)).toBe(sign);
  });
});

/** Mayor salto de la cámara entre cuadros consecutivos durante `frames` cuadros. */
function maxStep(camera: PerspectiveCamera, frames: number, act: (i: number) => void, step: (dt: number) => void): number {
  let prev = camera.position.clone();
  let worst = 0;
  for (let i = 0; i < frames; i++) {
    act(i);
    step(DT);
    worst = Math.max(worst, camera.position.distanceTo(prev));
    prev = camera.position.clone();
  }
  return worst;
}

describe('nav continuity (TCX-045)', () => {
  const settled = () => {
    const bus = createBus();
    const camera = new PerspectiveCamera(40, 16 / 9);
    const island = new Object3D();
    const rig = createRig({ camera, bus, landmarks: LANDMARKS, idleTourSeconds: 1e6, island: () => island, islandYaw: () => island.rotation.y });
    bus.emit({ type: 'select-landmark', index: 3 });
    for (let i = 0; i < 600; i++) rig.update(DT);
    return { rig, camera, island };
  };

  it('first_grab_does_not_jump_camera', () => {
    const { rig, camera } = settled();
    const worst = maxStep(camera, 60, (i) => {
      rig.drag(0.004 * Math.sin(i / 5), 0);
    }, (dt) => rig.update(dt));
    expect(worst).toBeLessThan(12);
  });

  it('first_zoom_continues_from_current_view', () => {
    const { rig, camera } = settled();
    const before = camera.position.clone();
    rig.zoom(0.01);
    rig.update(DT);
    expect(camera.position.distanceTo(before)).toBeLessThan(5);
    const worst = maxStep(camera, 20, () => rig.zoom(0.003), (dt) => rig.update(dt));
    expect(worst).toBeLessThan(12);
  });

  it('first_pan_continues_from_current_view', () => {
    const { rig, camera } = settled();
    const worst = maxStep(camera, 60, (i) => rig.pan(i < 5 ? 8 : 0, 0), (dt) => rig.update(dt));
    expect(worst).toBeLessThan(12);
  });

  it('nearest_switch_is_continuous', () => {
    const { rig, camera } = settled();
    rig.zoom(0.3);
    for (let i = 0; i < 400; i++) rig.update(DT);
    let worst = 0;
    let prev = camera.position.clone();
    for (let i = 0; i < 300; i++) {
      rig.pan(i % 2 === 0 ? 14 : 0, 0);
      rig.update(DT);
      worst = Math.max(worst, camera.position.distanceTo(prev));
      prev = camera.position.clone();
    }
    expect(worst).toBeLessThan(12);
  });
});
