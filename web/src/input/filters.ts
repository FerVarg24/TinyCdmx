export interface OneEuroOptions {
  /** Corte mínimo (Hz): menos = más suave en reposo. */
  minCutoff: number;
  /** Cuánto abre el corte la velocidad: más = menos retraso al moverse rápido. */
  beta: number;
  /** Corte (Hz) del filtro de la derivada. */
  dCutoff: number;
}

export const DEFAULT_ONE_EURO: OneEuroOptions = { minCutoff: 1.2, beta: 8, dCutoff: 1 };

export interface OneEuro {
  /** Valor filtrado; `t` en ms. */
  filter(x: number, t: number): number;
  reset(): void;
}

const alpha = (cutoff: number, dt: number): number => 1 / (1 + 1 / (2 * Math.PI * cutoff * dt));

/** Filtro One Euro (Casiez 2012): suaviza el temblor en reposo sin retrasar el movimiento rápido. */
export function createOneEuro(options: Partial<OneEuroOptions> = {}): OneEuro {
  const o = { ...DEFAULT_ONE_EURO, ...options };
  let prevX: number | null = null;
  let prevDx = 0;
  let prevT = 0;
  return {
    filter(x, t) {
      if (prevX === null) {
        prevX = x;
        prevT = t;
        return x;
      }
      const dt = Math.max((t - prevT) / 1000, 1e-3);
      const dx = (x - prevX) / dt;
      const dHat = prevDx + alpha(o.dCutoff, dt) * (dx - prevDx);
      const cutoff = o.minCutoff + o.beta * Math.abs(dHat);
      const xHat = prevX + alpha(cutoff, dt) * (x - prevX);
      prevX = xHat;
      prevDx = dHat;
      prevT = t;
      return xHat;
    },
    reset() {
      prevX = null;
      prevDx = 0;
    },
  };
}

/** Zona muerta: ignora variaciones menores a `eps` respecto al último valor aceptado. */
export function createDeadzone(eps: number): (x: number) => number {
  let held: number | null = null;
  return (x) => {
    if (held === null || Math.abs(x - held) >= eps) held = x;
    return held;
  };
}
