import type { HandFrame } from './hands';

type Hand = NonNullable<HandFrame>;
export type EngageState = 'inactive' | 'arming' | 'active';

export interface EngageOptions {
  /** Palma abierta sostenida (ms) para activar. */
  armMs: number;
  /** Cuadros válidos seguidos antes de empezar a armar (histéresis). */
  minStable: number;
  /** Tolerancia (ms) a un hueco mientras se arma. */
  graceMs: number;
  /** Sin mano válida (ms) para desactivar. */
  releaseMs: number;
  /** Caja de interacción en coordenadas normalizadas del cuadro. */
  box: { left: number; right: number; top: number; bottom: number };
  /** Tamaño mínimo de la mano (diagonal del recuadro); menor = persona lejana o de paso. */
  minSize: number;
}

export const DEFAULT_ENGAGE: EngageOptions = {
  armMs: 600,
  minStable: 3,
  graceMs: 150,
  releaseMs: 500,
  // Franja superior (cara/pelo) y borde inferior (brazos que bajan) quedan fuera.
  box: { left: 0.06, right: 0.94, top: 0.3, bottom: 0.88 },
  minSize: 0.12,
};

const WRIST = 0;
const THUMB_TIP = 4;
const INDEX_TIP = 8;
const FINGERS: Array<[number, number]> = [
  [8, 6],
  [12, 10],
  [16, 14],
  [20, 18],
];

const distTo = (frame: Hand, a: number, b: number) =>
  Math.hypot(frame[a].x - frame[b].x, frame[a].y - frame[b].y);

/** Diagonal del recuadro que contiene los 21 puntos. */
export function handSize(frame: Hand): number {
  const xs = frame.map((p) => p.x);
  const ys = frame.map((p) => p.y);
  return Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
}

export function handCenter(frame: Hand): { x: number; y: number } {
  const n = frame.length;
  return { x: frame.reduce((a, p) => a + p.x, 0) / n, y: frame.reduce((a, p) => a + p.y, 0) / n };
}

export function isPinch(frame: Hand): boolean {
  return distTo(frame, THUMB_TIP, INDEX_TIP) < 0.25 * handSize(frame);
}

export function isOpenPalm(frame: Hand): boolean {
  return FINGERS.every(([tip, pip]) => distTo(frame, tip, WRIST) > distTo(frame, pip, WRIST)) && !isPinch(frame);
}

export function isClosedFist(frame: Hand): boolean {
  return FINGERS.every(([tip, pip]) => distTo(frame, tip, WRIST) < distTo(frame, pip, WRIST));
}

export interface EngageResult {
  state: EngageState;
  /** Manos que pueden mover la cámara (vacías si no está activo o la mano es inválida). */
  first: HandFrame;
  second: HandFrame;
  /** Se acaba de pasar de activo a inactivo en este cuadro. */
  deactivated: boolean;
}

export interface Engage {
  update(first: HandFrame, second: HandFrame, t: number): EngageResult;
}

/** Compuerta de activación: nada llega a los gestos hasta que una palma abierta se sostiene dentro de la caja. */
export function createEngage(options: Partial<EngageOptions> = {}): Engage {
  const o = { ...DEFAULT_ENGAGE, ...options };
  let state: EngageState = 'inactive';
  let stable = 0;
  let armSince: number | null = null;
  let gapSince: number | null = null;
  let invalidSince: number | null = null;

  const valid = (f: HandFrame): HandFrame => {
    if (!f || handSize(f) < o.minSize) return null;
    const c = handCenter(f);
    const inside = c.x >= o.box.left && c.x <= o.box.right && c.y >= o.box.top && c.y <= o.box.bottom;
    return inside ? f : null;
  };
  const reset = (): void => {
    state = 'inactive';
    stable = 0;
    armSince = null;
    gapSince = null;
    invalidSince = null;
  };

  return {
    update(rawFirst, rawSecond, t) {
      const a = valid(rawFirst);
      const b = valid(rawSecond);
      const first = a ?? b;
      const second = a && b ? b : null;
      let deactivated = false;

      if (state === 'active') {
        if (first) invalidSince = null;
        else {
          invalidSince ??= t;
          if (t - invalidSince >= o.releaseMs) {
            reset();
            deactivated = true;
          }
        }
      } else if (first && isOpenPalm(first)) {
        gapSince = null;
        stable++;
        if (stable >= o.minStable) {
          armSince ??= t;
          state = 'arming';
          if (t - armSince >= o.armMs) {
            state = 'active';
            invalidSince = null;
          }
        }
      } else if (state === 'arming') {
        gapSince ??= t;
        if (t - gapSince > o.graceMs) reset();
      } else {
        stable = 0;
      }
      return state === 'active'
        ? { state, first, second, deactivated }
        : { state, first: null, second: null, deactivated };
    },
  };
}
