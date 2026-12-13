import { describe, expect, it } from 'vitest';
import { createFrameMeter } from './meter';

describe('medidor de cuadro', () => {
  it('frame_meter_reports_mean_and_p95', () => {
    const m = createFrameMeter(100);
    for (let i = 1; i <= 100; i++) m.push(i); // 1..100 ms
    const s = m.stats();
    expect(s.count).toBe(100);
    expect(s.mean).toBeCloseTo(50.5, 5);
    expect(s.p95).toBe(95);
    expect(s.fps).toBeCloseTo(1000 / 50.5, 5);
  });

  it('frame_meter_keeps_only_the_last_window_and_handles_empty', () => {
    const m = createFrameMeter(4);
    expect(m.stats()).toEqual({ count: 0, mean: 0, p95: 0, fps: 0 });
    [100, 100, 10, 10, 10, 10].forEach((v) => m.push(v));
    const s = m.stats();
    expect(s.count).toBe(4);
    expect(s.mean).toBe(10);
    expect(s.p95).toBe(10);
  });
});
