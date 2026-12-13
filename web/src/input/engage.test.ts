import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { AppEvent } from '../contracts';
import { handAtXY, pinchAt } from './fake-hands';
import { createGestureMachine } from './gestures';
import type { HandFrame } from './hands';

const STEP = 33;

function setup() {
  const events: AppEvent[] = [];
  const calls: string[] = [];
  const drags: Array<[number, number]> = [];
  const controls = {
    drag: (a: number, b: number) => {
      calls.push('drag');
      drags.push([a, b]);
    },
    release: () => calls.push('release'),
    pan: () => calls.push('pan'),
    zoom: () => calls.push('zoom'),
  };
  const machine = createGestureMachine((e) => events.push(e), { engage: true }, controls);
  let t = 0;
  const run = (ms: number, frame: (i: number) => HandFrame, second?: (i: number) => HandFrame) => {
    const n = Math.round(ms / STEP);
    for (let i = 0; i < n; i++) {
      machine.update(frame(i), t, second?.(i));
      t += STEP;
    }
  };
  const lastMode = () => events.filter((e) => e.type === 'gesture-state').at(-1);
  return { events, calls, drags, run, lastMode };
}

const engagedSetup = () => {
  const s = setup();
  s.run(900, () => handAtXY(0.5, 0.7));
  return s;
};

let voice = 0;
const onVoice = () => voice++;
let engageStates: string[] = [];
const onEngage = (e: Event) => engageStates.push((e as CustomEvent).detail.state);
beforeEach(() => {
  voice = 0;
  engageStates = [];
  window.addEventListener('tcx:voice-gesture', onVoice);
  window.addEventListener('tcx:engage', onEngage);
});
afterEach(() => {
  window.removeEventListener('tcx:voice-gesture', onVoice);
  window.removeEventListener('tcx:engage', onEngage);
});

describe('activación explícita', () => {
  it('engage_requires_open_palm_hold', () => {
    const s = setup();
    // un puño en la caja nunca activa
    s.run(1500, () => handAtXY(0.5, 0.7, false));
    expect(engageStates).not.toContain('active');
    // palma abierta menos de 0.6 s: arma pero no activa; un swipe en ese tiempo no cuenta
    s.run(400, (i) => handAtXY(0.5 - i * 0.02, 0.7));
    expect(engageStates.at(-1)).toBe('arming');
    expect(s.events.some((e) => e.type === 'swipe' || e.type === 'hand-detected')).toBe(false);
    s.run(400, () => handAtXY(0.3, 0.7)); // sigue abierta
    expect(engageStates.at(-1)).toBe('active');
    expect(s.events.some((e) => e.type === 'hand-detected')).toBe(true);
  });

  it('face_touch_does_not_move_camera', () => {
    const s = setup();
    // mano abierta y luego puño en la franja de la cara, moviéndose, durante 3 s
    s.run(1500, (i) => handAtXY(0.5 + Math.sin(i / 3) * 0.1, 0.22));
    s.run(1500, (i) => handAtXY(0.5 + Math.sin(i / 3) * 0.1, 0.22, false));
    expect(s.calls).toEqual([]);
    expect(s.events.filter((e) => e.type !== 'gesture-state')).toEqual([]);
    expect(engageStates).not.toContain('active');
  });

  it('passerby_small_hand_is_ignored', () => {
    const s = setup();
    s.run(2500, (i) => handAtXY(0.5 + i * 0.004, 0.7, true, 0.2));
    expect(engageStates).not.toContain('active');
    expect(s.calls).toEqual([]);
    expect(s.events.filter((e) => e.type !== 'gesture-state')).toEqual([]);
  });

  it('lowering_hands_disengages_without_drift', () => {
    const s = engagedSetup();
    s.run(500, () => handAtXY(0.5, 0.7, false)); // puño agarrado
    s.run(300, (i) => handAtXY(0.5 + i * 0.002, 0.7, false));
    expect(s.drags.length).toBeGreaterThan(0);
    // baja los brazos hasta salir por abajo del cuadro
    s.run(600, (i) => handAtXY(0.5, 0.7 + i * 0.03, false));
    const afterLeaving = s.calls.length;
    const releasedAt = s.calls.lastIndexOf('release');
    expect(releasedAt).toBeGreaterThanOrEqual(0);
    s.run(1000, () => handAtXY(0.5, 1.05, false));
    expect(s.calls.length).toBe(afterLeaving); // nada se mueve después
    expect(s.calls.slice(releasedAt + 1)).toEqual([]);
    expect(engageStates.at(-1)).toBe('inactive');
    expect(s.events.some((e) => e.type === 'hand-lost')).toBe(true);
    expect(s.lastMode()).toEqual({ type: 'gesture-state', mode: 'idle', hands: 0 });
  });
});

describe('vocabulario de gestos activado', () => {
  it('fist_drag_rotates_smoothly', () => {
    const s = engagedSetup();
    s.run(400, () => handAtXY(0.5, 0.7, false));
    s.drags.length = 0;
    // deriva a la derecha con temblor mayor que el paso: el giro no debe ir y venir
    s.run(1300, (i) => handAtXY(0.5 + i * 0.003 + (i % 2 ? 0.004 : -0.004), 0.7, false));
    expect(s.lastMode()).toEqual({ type: 'gesture-state', mode: 'grab-rotate', hands: 1 });
    expect(s.drags.length).toBeGreaterThan(5);
    expect(s.drags.every(([yaw]) => yaw >= 0)).toBe(true);
    const total = s.drags.reduce((a, [yaw]) => a + yaw, 0);
    expect(total).toBeGreaterThan(0.1);
  });

  it('open_palm_swipe_works_only_when_engaged', () => {
    const s = engagedSetup();
    s.run(400, (i) => handAtXY(0.5 - i * 0.03, 0.7));
    expect(s.events.filter((e) => e.type === 'swipe')).toEqual([{ type: 'swipe', direction: 'right' }]);
  });

  it('pinch_hold_emits_voice_gesture', () => {
    const s = engagedSetup();
    s.run(500, () => pinchAt(0.5, 0.7));
    expect(voice).toBe(0);
    s.run(500, () => pinchAt(0.5, 0.7));
    expect(voice).toBe(1);
    s.run(1000, () => pinchAt(0.5, 0.7)); // sostenerlo no repite
    expect(voice).toBe(1);
    s.run(200, () => handAtXY(0.5, 0.7));
    s.run(1000, () => pinchAt(0.5, 0.7));
    expect(voice).toBe(2);
  });

  it('pinch_does_nothing_when_not_engaged', () => {
    const s = setup();
    s.run(2000, () => pinchAt(0.5, 0.7));
    expect(voice).toBe(0);
  });
});
