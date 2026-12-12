import { describe, expect, it } from 'vitest';
import { PerspectiveCamera } from 'three';
import { createBus } from '../core/events';
import { LANDMARKS } from '../data/landmarks';
import type { AppEvent } from '../contracts';
import { FAR_DIST, NEAR_DIST, createRig } from './rig';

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
