import type { AppEvent, GestureMode } from '../contracts';
import type { NavControl } from '../nav/control';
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
  /** Puño sostenido (ms) antes de agarrar la maqueta; deja pasar los swipes. */
  grabMs: number;
}

export const DEFAULT_GESTURES: GestureOptions = {
  swipeDistance: 0.12,
  swipeWindowMs: 700,
  cooldownMs: 500,
  holdMs: 1000,
  lostFrames: 5,
  grabMs: 250,
};

/** Giro completo de la isla ≈ 0.67 del ancho del cuadro. */
const YAW_GAIN = Math.PI * 3;
const TILT_GAIN = 1.2;
const ZOOM_GAIN = 3;
/** Metros de pan por unidad normalizada de movimiento del punto medio. */
const PAN_GAIN = 900;
const SWIPE_MODE_MS = 400;
/** Ventana (ms) para medir si la mano ya frenó y se puede rearmar el swipe. */
const REARM_WINDOW_MS = 150;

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

function isClosedFist(frame: NonNullable<HandFrame>): boolean {
  const wrist = frame[WRIST];
  const dist = (i: number) => Math.hypot(frame[i].x - wrist.x, frame[i].y - wrist.y);
  return FINGERS.every(([tip, pip]) => dist(tip) < dist(pip));
}

export interface GestureMachine {
  update(frame: HandFrame, t: number, second?: HandFrame): void;
}

export function createGestureMachine(
  emit: (e: AppEvent) => void,
  options: Partial<GestureOptions> = {},
  controls?: NavControl,
): GestureMachine {
  const o = { ...DEFAULT_GESTURES, ...options };
  let present = false;
  let missing = 0;
  let trail: Array<{ x: number; t: number }> = [];
  let lastSwipe = -Infinity;
  let armed = true;
  let lastDir = 0;
  let openSince: number | null = null;
  let holdFired = false;
  let hands: 0 | 1 | 2 = 0;
  let mode: GestureMode = 'idle';
  let reported = '';
  let fistSince: number | null = null;
  let grabbed = false;
  let grabLocked = false;
  let swipeUntil = -Infinity;
  let lastWrist: { x: number; y: number } | null = null;
  let lastSpread: number | null = null;
  let lastMid: { x: number; y: number } | null = null;

  const report = (): void => {
    const key = `${mode}:${hands}`;
    if (key === reported) return;
    reported = key;
    emit({ type: 'gesture-state', mode, hands });
  };
  const releaseGrab = (): void => {
    if (grabbed) controls?.release();
    grabbed = false;
    lastWrist = null;
  };

  return {
    update(first, t, second) {
      const frame = first ?? second ?? null;
      const other = first ? (second ?? null) : null;
      if (!frame) {
        if (!present) return;
        missing++;
        if (missing >= o.lostFrames) {
          present = false;
          trail = [];
          openSince = null;
          holdFired = false;
          fistSince = null;
          grabLocked = false;
          lastSpread = null;
          lastMid = null;
          releaseGrab();
          hands = 0;
          mode = 'idle';
          emit({ type: 'hand-lost' });
          report();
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

      if (other) {
        // Dos manos: zoom por separación y pan por el punto medio.
        const a = frame[WRIST], b = other[WRIST];
        const spread = Math.hypot(a.x - b.x, a.y - b.y);
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        if (lastSpread !== null && lastMid) {
          controls?.zoom((spread - lastSpread) * ZOOM_GAIN);
          controls?.pan(-(mid.x - lastMid.x) * PAN_GAIN, -(mid.y - lastMid.y) * PAN_GAIN);
        }
        lastSpread = spread;
        lastMid = mid;
        releaseGrab();
        trail = [];
        openSince = null;
        holdFired = false;
        fistSince = null;
        hands = 2;
        mode = 'two-hand-zoom';
        report();
        return;
      }
      lastSpread = null;
      lastMid = null;
      hands = 1;

      const x = frame[WRIST].x;
      if (grabbed) trail = [];
      trail.push({ x, t });
      trail = trail.filter((p) => t - p.t <= o.swipeWindowMs);
      // El mayor desplazamiento dentro de la ventana, para detectar también un regreso inmediato.
      let dx = 0;
      for (const p of trail) if (Math.abs(x - p.x) > Math.abs(dx)) dx = x - p.x;
      // El puño es para rotar: pasado el margen de agarre ya no cuenta como swipe.
      const fistHeld = fistSince !== null && t - fistSince >= o.grabMs && isClosedFist(frame);
      if (t - lastSwipe >= o.cooldownMs && !fistHeld && !grabbed) {
        if (!armed) {
          // Rearma si la mano frena o regresa; no hace falta quedarse quieta.
          const recent = trail.find((p) => t - p.t <= REARM_WINDOW_MS) ?? trail[0];
          const slow = Math.abs(x - recent.x) < o.swipeDistance / 4;
          if (slow || Math.sign(dx) === -lastDir) armed = true;
        }
        if (armed && Math.abs(dx) >= o.swipeDistance) {
          lastSwipe = t;
          swipeUntil = t + SWIPE_MODE_MS;
          grabLocked = true;
          releaseGrab();
          armed = false;
          lastDir = Math.sign(dx);
          trail = [{ x, t }];
          // La webcam no espeja: la mano a la derecha del usuario baja en x → siguiente.
          emit({ type: 'swipe', direction: dx < 0 ? 'right' : 'left' });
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

      if (isClosedFist(frame)) {
        fistSince ??= t;
        if (!grabbed && !grabLocked && t - fistSince >= o.grabMs) {
          grabbed = true;
          lastWrist = { x, y: frame[WRIST].y };
        } else if (grabbed && lastWrist) {
          const y = frame[WRIST].y;
          if (x !== lastWrist.x || y !== lastWrist.y) {
            controls?.drag((x - lastWrist.x) * YAW_GAIN, (y - lastWrist.y) * TILT_GAIN);
          }
          lastWrist = { x, y };
        }
      } else {
        fistSince = null;
        grabLocked = false;
        releaseGrab();
      }
      mode = grabbed ? 'grab-rotate' : t < swipeUntil ? 'swipe' : 'idle';
      report();
    },
  };
}
