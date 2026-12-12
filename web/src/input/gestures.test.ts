import { describe, expect, it } from 'vitest';
import { createBus } from '../core/events';
import type { AppEvent } from '../contracts';
import { FakeHands, handAt } from './fake-hands';
import { createGestureMachine } from './gestures';

function setup() {
  const bus = createBus();
  const events: AppEvent[] = [];
  for (const type of ['hand-detected', 'hand-lost', 'swipe', 'hold-open'] as const) {
    bus.on(type, (e) => events.push(e));
  }
  const hands = new FakeHands();
  const machine = createGestureMachine((e) => bus.emit(e));
  hands.onFrame((frame, t) => machine.update(frame, t));
  return { hands, events };
}

describe('gestures', () => {
  it('emits_hand_detected_on_first_frame_with_hand', () => {
    const { hands, events } = setup();
    hands.push(handAt(0.5), 0);
    hands.push(handAt(0.5), 33);
    expect(events).toEqual([{ type: 'hand-detected' }]);
  });

  it('detects_swipe_right_with_hysteresis', () => {
    const { hands, events } = setup();
    for (let i = 0; i <= 10; i++) hands.push(handAt(0.2 + i * 0.05, false), i * 33);
    expect(events.filter((e) => e.type === 'swipe')).toEqual([{ type: 'swipe', direction: 'right' }]);
    // el enfriamiento evita un segundo disparo con el mismo movimiento
    for (let i = 11; i <= 14; i++) hands.push(handAt(0.7 + (i - 10) * 0.05, false), i * 33);
    expect(events.filter((e) => e.type === 'swipe')).toHaveLength(1);
  });

  it('ignores_jitter_below_threshold', () => {
    const { hands, events } = setup();
    for (let i = 0; i < 40; i++) hands.push(handAt(0.5 + (i % 2 ? 0.01 : -0.01), false), i * 33);
    expect(events.filter((e) => e.type === 'swipe')).toEqual([]);
  });

  it('emits_hold_open_after_one_second_open_palm', () => {
    const { hands, events } = setup();
    hands.push(handAt(0.5), 0);
    hands.push(handAt(0.5), 900);
    expect(events.some((e) => e.type === 'hold-open')).toBe(false);
    hands.push(handAt(0.5), 1050);
    hands.push(handAt(0.5), 1500);
    expect(events.filter((e) => e.type === 'hold-open')).toHaveLength(1);
  });

  it('emits_hand_lost_after_frames_without_hand', () => {
    const { hands, events } = setup();
    hands.push(handAt(0.5), 0);
    hands.push(null, 33);
    expect(events.some((e) => e.type === 'hand-lost')).toBe(false);
    for (let i = 2; i < 10; i++) hands.push(null, i * 33);
    expect(events.filter((e) => e.type === 'hand-lost')).toHaveLength(1);
  });
});
