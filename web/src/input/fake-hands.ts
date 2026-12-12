import type { HandFrame, HandSource } from './hands';

/** Fuente de manos para tests: el test empuja los frames a mano. */
export class FakeHands implements HandSource {
  private listener: ((frame: HandFrame, t: number, second?: HandFrame) => void) | null = null;
  started = false;

  async start(): Promise<void> {
    this.started = true;
  }

  stop(): void {
    this.started = false;
  }

  onFrame(cb: (frame: HandFrame, t: number, second?: HandFrame) => void): void {
    this.listener = cb;
  }

  push(frame: HandFrame, t: number, second: HandFrame = null): void {
    this.listener?.(frame, t, second);
  }
}

/** 21 landmarks de una mano con la muñeca en (x, 0.8). Palma abierta o puño. */
export function handAt(x: number, open = true): HandFrame {
  const pts = Array.from({ length: 21 }, () => ({ x, y: 0.8, z: 0 }));
  const tips = [8, 12, 16, 20];
  tips.forEach((tip, i) => {
    pts[tip - 2] = { x: x + (i - 1.5) * 0.02, y: 0.6, z: 0 };
    pts[tip] = { x: x + (i - 1.5) * 0.02, y: open ? 0.4 : 0.65, z: 0 };
  });
  return pts;
}
