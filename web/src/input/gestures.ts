import type { AppEvent, GestureMode } from '../contracts';
import type { NavControl } from '../nav/control';
import { createEngage, isClosedFist, isOpenPalm, isPinch, type EngageState } from './engage';
import { createDeadzone, createOneEuro, type OneEuro } from './filters';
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
  /** Exige activación explícita (palma abierta ~0.6 s en la caja), filtra posiciones y habilita el pellizco. */
  engage: boolean;
  /** Pellizco sostenido (ms) que dispara `tcx:voice-gesture`. */
  pinchMs: number;
}

export const DEFAULT_GESTURES: GestureOptions = {
  swipeDistance: 0.12,
  swipeWindowMs: 700,
  cooldownMs: 500,
  holdMs: 1000,
  lostFrames: 5,
  grabMs: 250,
  engage: false,
  pinchMs: 800,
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
/** Zona muerta (cuadro normalizado) sobre la posición ya filtrada. */
const POS_DEADZONE = 0.0015;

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
  const gate = o.engage ? createEngage() : null;
  const smooth = o.engage;
  const mk = (): OneEuro | null => (smooth ? createOneEuro() : null);
  const fx = mk(), fy = mk(), fSpread = mk(), fMx = mk(), fMy = mk();
  const dzX = createDeadzone(POS_DEADZONE), dzY = createDeadzone(POS_DEADZONE);
  const sm = (f: OneEuro | null, v: number, t: number): number => (f ? f.filter(v, t) : v);
  let pinchSince: number | null = null;
  let pinchFired = false;
  let engageState: EngageState | null = null;

  const setEngage = (next: EngageState): void => {
    if (next === engageState) return;
    engageState = next;
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('tcx:engage', { detail: { state: next } }));
  };
  const resetFilters = (): void => {
    for (const f of [fx, fy, fSpread, fMx, fMy]) f?.reset();
  };

  const report = (): void => {
    const key = `${mode}:${hands}`;
    if (key === reported) return;
    reported = key;
    emit({ type: 'gesture-state', mode, hands });
  };
  const lose = (): void => {
    present = false;
    missing = 0;
    trail = [];
    openSince = null;
    holdFired = false;
    fistSince = null;
    grabLocked = false;
    lastSpread = null;
    lastMid = null;
    pinchSince = null;
    pinchFired = false;
    resetFilters();
    releaseGrab();
    hands = 0;
    mode = 'idle';
    emit({ type: 'hand-lost' });
    report();
  };
  const releaseGrab = (): void => {
    if (grabbed) controls?.release();
    grabbed = false;
    lastWrist = null;
  };

  return {
    update(rawFirst, t, rawSecond) {
      let first = rawFirst;
      let second = rawSecond;
      let deactivated = false;
      if (gate) {
        const g = gate.update(rawFirst, rawSecond ?? null, t);
        first = g.first;
        second = g.second;
        deactivated = g.deactivated;
        setEngage(g.state);
      }
      const frame = first ?? second ?? null;
      const other = first ? (second ?? null) : null;
      if (!frame || deactivated) {
        if (!present) return;
        missing++;
        if (missing >= o.lostFrames || deactivated) lose();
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
        const spread = sm(fSpread, Math.hypot(a.x - b.x, a.y - b.y), t);
        const mid = { x: sm(fMx, (a.x + b.x) / 2, t), y: sm(fMy, (a.y + b.y) / 2, t) };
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
        pinchSince = null;
        pinchFired = false;
        fx?.reset();
        fy?.reset();
        hands = 2;
        mode = 'two-hand-zoom';
        report();
        return;
      }
      if (lastSpread !== null) {
        fSpread?.reset();
        fMx?.reset();
        fMy?.reset();
      }
      lastSpread = null;
      lastMid = null;
      hands = 1;

      const x = frame[WRIST].x;
      const sx = smooth ? dzX(sm(fx, x, t)) : x;
      const sy = smooth ? dzY(sm(fy, frame[WRIST].y, t)) : frame[WRIST].y;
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

      if (gate && isPinch(frame)) {
        pinchSince ??= t;
        if (!pinchFired && t - pinchSince >= o.pinchMs) {
          pinchFired = true;
          if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('tcx:voice-gesture'));
        }
      } else {
        pinchSince = null;
        pinchFired = false;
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
          lastWrist = { x: sx, y: sy };
        } else if (grabbed && lastWrist) {
          if (sx !== lastWrist.x || sy !== lastWrist.y) {
            controls?.drag((sx - lastWrist.x) * YAW_GAIN, (sy - lastWrist.y) * TILT_GAIN);
          }
          lastWrist = { x: sx, y: sy };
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
