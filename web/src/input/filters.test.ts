import { describe, expect, it } from 'vitest';
import { createDeadzone, createOneEuro } from './filters';

const std = (xs: number[]) => {
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length);
};

describe('filtros de posición', () => {
  it('one_euro_filter_removes_jitter', () => {
    const f = createOneEuro();
    const raw: number[] = [];
    const out: number[] = [];
    for (let i = 0; i < 90; i++) {
      const x = 0.5 + (i % 2 ? 0.006 : -0.006);
      raw.push(x);
      out.push(f.filter(x, i * 33));
    }
    expect(std(out.slice(10))).toBeLessThan(std(raw.slice(10)) / 3);
  });

  it('one_euro_follows_fast_movement_with_small_lag', () => {
    const f = createOneEuro();
    let last = 0;
    for (let i = 0; i < 30; i++) last = f.filter(i * 0.02, i * 33);
    expect(29 * 0.02 - last).toBeLessThan(0.08);
  });

  it('deadzone_holds_small_changes_and_passes_large_ones', () => {
    const dz = createDeadzone(0.01);
    expect(dz(0.5)).toBe(0.5);
    expect(dz(0.504)).toBe(0.5);
    expect(dz(0.52)).toBe(0.52);
  });
});
