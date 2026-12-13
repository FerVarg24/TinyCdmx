export interface FrameStats {
  count: number;
  /** Tiempo medio de cuadro (ms). */
  mean: number;
  /** Percentil 95 del tiempo de cuadro (ms). */
  p95: number;
  fps: number;
}

/** Ventana deslizante de tiempos de cuadro (ms) con media, p95 y FPS. */
export function createFrameMeter(windowSize = 120) {
  const times: number[] = [];
  return {
    push(ms: number): void {
      times.push(ms);
      if (times.length > windowSize) times.shift();
    },
    stats(): FrameStats {
      const n = times.length;
      if (!n) return { count: 0, mean: 0, p95: 0, fps: 0 };
      const mean = times.reduce((a, b) => a + b, 0) / n;
      const sorted = [...times].sort((a, b) => a - b);
      const p95 = sorted[Math.min(n - 1, Math.ceil(n * 0.95) - 1)];
      return { count: n, mean, p95, fps: 1000 / mean };
    },
  };
}
