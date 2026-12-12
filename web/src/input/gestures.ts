import type { AppEvent } from '../contracts';
import type { HandFrame } from './hands';

export interface GestureOptions {
  /** Desplazamiento horizontal normalizado mínimo para un swipe. */
  swipeDistance: number;
  /** Ventana (ms) en la que debe ocurrir ese desplazamiento. */
  swipeWindowMs: number;
  /** Enfriamiento (ms) tras un swipe. */
  cooldownMs: number;
  /** Duración (ms) de palma abierta para `hold-open`. */
  holdMs: number;
  /** Frames seguidos sin mano para `hand-lost`. */
  lostFrames: number;
}

export const DEFAULT_GESTURES: GestureOptions = {
  swipeDistance: 0.3,
  swipeWindowMs: 500,
  cooldownMs: 800,
  holdMs: 1000,
  lostFrames: 5,
};

const WRIST = 0;
const FINGERS: Array<[number, number]> = [
  [8, 6],
  [12, 10],
  [16, 14],
  [20, 18],
];

function isOpenPalm(frame: NonNullable<HandFrame>): boolean {
  const wrist = frame[WRIST];
  const dist = (i: number) => Math.hypot(frame[i].x - wrist.x, frame[i].y - wrist.y);
  return FINGERS.every(([tip, pip]) => dist(tip) > dist(pip));
}

export interface GestureMachine {
  update(frame: HandFrame, t: number): void;
}

export function createGestureMachine(
  emit: (e: AppEvent) => void,
  options: Partial<GestureOptions> = {},
): GestureMachine {
  const o = { ...DEFAULT_GESTURES, ...options };
  let present = false;
  let missing = 0;
  let trail: Array<{ x: number; t: number }> = [];
  let lastSwipe = -Infinity;
  let armed = true;
  let openSince: number | null = null;
  let holdFired = false;

  return {
    update(frame, t) {
      if (!frame) {
        if (!present) return;
        missing++;
        if (missing >= o.lostFrames) {
          present = false;
          trail = [];
          openSince = null;
          holdFired = false;
          emit({ type: 'hand-lost' });
        }
        return;
      }
      missing = 0;
      if (!present) {
        present = true;
        trail = [];
        armed = true;
        emit({ type: 'hand-detected' });
      }

      const x = frame[WRIST].x;
      trail.push({ x, t });
      trail = trail.filter((p) => t - p.t <= o.swipeWindowMs);
      const dx = x - trail[0].x;
      if (t - lastSwipe >= o.cooldownMs) {
        // Histéresis: tras un swipe la mano debe quedarse casi quieta para rearmar.
        if (!armed && Math.abs(dx) < o.swipeDistance / 3) armed = true;
        if (armed && Math.abs(dx) >= o.swipeDistance) {
          lastSwipe = t;
          armed = false;
          trail = [{ x, t }];
          emit({ type: 'swipe', direction: dx > 0 ? 'right' : 'left' });
        }
      }

      if (isOpenPalm(frame)) {
        openSince ??= t;
        if (!holdFired && t - openSince >= o.holdMs) {
          holdFired = true;
          emit({ type: 'hold-open' });
        }
      } else {
        openSince = null;
        holdFired = false;
      }
    },
  };
}
