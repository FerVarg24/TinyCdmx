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
    for (let i = 0; i <= 10; i++) hands.push(handAt(0.8 - i * 0.05, false), i * 33);
    expect(events.filter((e) => e.type === 'swipe')).toEqual([{ type: 'swipe', direction: 'right' }]);
    // el enfriamiento evita un segundo disparo con el mismo movimiento
    for (let i = 11; i <= 14; i++) hands.push(handAt(0.3 - (i - 10) * 0.05, false), i * 33);
    expect(events.filter((e) => e.type === 'swipe')).toHaveLength(1);
  });

  it('ignores_jitter_below_threshold', () => {
    const { hands, events } = setup();
    for (let i = 0; i < 40; i++) hands.push(handAt(0.5 + (i % 2 ? 0.01 : -0.01), false), i * 33);
    expect(events.filter((e) => e.type === 'swipe')).toEqual([]);
  });

  it('natural_lateral_move_of_15_percent_triggers_swipe', () => {
    const { hands, events } = setup();
    for (let i = 0; i <= 10; i++) hands.push(handAt(0.5 - i * 0.015), i * 50);
    expect(events.filter((e) => e.type === 'swipe')).toHaveLength(1);
  });

  it('moving_hand_to_user_right_goes_to_next', () => {
    const { hands, events } = setup();
    // la webcam no espeja: la mano a la derecha del usuario baja en x
    for (let i = 0; i <= 8; i++) hands.push(handAt(0.6 - i * 0.02), i * 50);
    expect(events.filter((e) => e.type === 'swipe')).toEqual([{ type: 'swipe', direction: 'right' }]);
    const left = setup();
    for (let i = 0; i <= 8; i++) left.hands.push(handAt(0.4 + i * 0.02), i * 50);
    expect(left.events.filter((e) => e.type === 'swipe')).toEqual([{ type: 'swipe', direction: 'left' }]);
  });

  it('jitter_and_still_open_palm_do_not_swipe', () => {
    const { hands, events } = setup();
    for (let i = 0; i < 60; i++) hands.push(handAt(0.5 + (i % 3 === 0 ? 0.02 : -0.01)), i * 33);
    expect(events.filter((e) => e.type === 'swipe')).toEqual([]);
  });

  it('closed_fist_drag_never_swipes', () => {
    const { hands, events } = setup();
    for (let i = 0; i < 12; i++) hands.push(handAt(0.5, false), i * 33);
    for (let i = 0; i < 30; i++) hands.push(handAt(0.5 - i * 0.01, false), 400 + i * 33);
    expect(events.filter((e) => e.type === 'swipe')).toEqual([]);
  });

  it('second_swipe_works_after_500ms_without_holding_still', () => {
    const { hands, events } = setup();
    for (let i = 0; i <= 8; i++) hands.push(handAt(0.7 - i * 0.02), i * 50);
    expect(events.filter((e) => e.type === 'swipe')).toHaveLength(1);
    // la mano regresa sin quedarse quieta, pasado el enfriamiento
    for (let i = 0; i <= 8; i++) hands.push(handAt(0.54 + i * 0.02), 700 + i * 50);
    expect(events.filter((e) => e.type === 'swipe')).toEqual([
      { type: 'swipe', direction: 'right' },
      { type: 'swipe', direction: 'left' },
    ]);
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

  it('emits_gesture_state_on_mode_change', () => {
    const bus = createBus();
    const states: AppEvent[] = [];
    bus.on('gesture-state', (e) => states.push(e));
    const machine = createGestureMachine((e) => bus.emit(e));
    const hands = new FakeHands();
    hands.onFrame((a, t, b) => machine.update(a, t, b));
    hands.push(handAt(0.5), 0);
    expect(states.at(-1)).toEqual({ type: 'gesture-state', mode: 'idle', hands: 1 });
    // puño sostenido → grab-rotate
    for (let i = 1; i <= 12; i++) hands.push(handAt(0.5, false), i * 33);
    expect(states.at(-1)).toEqual({ type: 'gesture-state', mode: 'grab-rotate', hands: 1 });
    const n = states.length;
    hands.push(handAt(0.5, false), 13 * 33);
    expect(states).toHaveLength(n); // sin cambio no hay evento
    hands.push(handAt(0.4), 500, handAt(0.6));
    expect(states.at(-1)).toEqual({ type: 'gesture-state', mode: 'two-hand-zoom', hands: 2 });
    for (let i = 0; i < 6; i++) hands.push(null, 600 + i * 33);
    expect(states.at(-1)).toEqual({ type: 'gesture-state', mode: 'idle', hands: 0 });
  });

  it('fist_drag_calls_controls_after_grab_delay', () => {
    const drags: Array<[number, number]> = [];
    let released = 0;
    const controls = { drag: (a: number, b: number) => drags.push([a, b]), release: () => released++, pan: () => {}, zoom: () => {} };
    const machine = createGestureMachine(() => {}, {}, controls);
    for (let i = 0; i <= 8; i++) machine.update(handAt(0.5, false), i * 33);
    expect(drags).toHaveLength(0); // aún no se engancha
    for (let i = 9; i <= 20; i++) machine.update(handAt(0.5 + (i - 9) * 0.004, false), i * 33);
    expect(drags.length).toBeGreaterThan(0);
    expect(drags[0][0]).toBeGreaterThan(0);
    machine.update(handAt(0.55), 21 * 33);
    expect(released).toBe(1);
  });
});
