import { describe, expect, it } from 'vitest';
import { createPostfxController, PRESETS } from './postfx';
import { EffectAttribute } from 'postprocessing';
import { TiltShiftEffect, tiltShiftBlur } from './tiltshift';

describe('postproceso', () => {
  it('brightness_step_raises_exposure_and_bloom', () => {
    const fx = createPostfxController();
    const before = { ...fx.state };
    fx.adjustBrightness(1);
    expect(fx.state.exposure).toBeGreaterThan(before.exposure);
    expect(fx.state.bloom).toBeGreaterThan(before.bloom);
    fx.adjustBrightness(-2);
    expect(fx.state.exposure).toBeLessThan(before.exposure);
    expect(fx.state.bloom).toBeLessThan(before.bloom);
  });

  it('brightness_is_clamped_to_safe_range', () => {
    const fx = createPostfxController();
    fx.adjustBrightness(1000);
    const hi = { ...fx.state };
    fx.adjustBrightness(1);
    expect(fx.state).toEqual(hi);
    expect(hi.exposure).toBeLessThanOrEqual(2);
    expect(hi.bloom).toBeLessThanOrEqual(2.5);
    fx.adjustBrightness(-1000);
    expect(fx.state.exposure).toBeGreaterThan(0.2);
    expect(fx.state.bloom).toBeGreaterThanOrEqual(0);
  });

  it('set_preset_switches_bloom_strength', () => {
    const fx = createPostfxController();
    fx.setPreset('atardecer');
    const sunset = fx.state.bloom;
    fx.setPreset('neon');
    expect(fx.state.bloom).toBeGreaterThan(sunset);
    expect(fx.state.bloom).toBeCloseTo(PRESETS.neon.bloom);
  });

  it('tiltshift_blurs_edges_not_center', () => {
    expect(tiltShiftBlur(0.5)).toBe(0);
    expect(tiltShiftBlur(0.02)).toBeGreaterThan(0.5);
    expect(tiltShiftBlur(0.98)).toBeGreaterThan(0.5);
    expect(tiltShiftBlur(0.2)).toBeLessThan(tiltShiftBlur(0.05));
  });

  it('tiltshift_weight_is_continuous_at_focus_edge', () => {
    let maxStep = 0;
    for (let i = 0; i < 1000; i++) maxStep = Math.max(maxStep, Math.abs(tiltShiftBlur((i + 1) / 1000) - tiltShiftBlur(i / 1000)));
    expect(maxStep).toBeLessThan(0.02);
    expect(tiltShiftBlur(0.5 - 0.18 - 1e-4)).toBeLessThan(1e-3);
    // el desenfoque lee el mismo búfer procesado que la zona nítida: pasada propia, sin salto de color
    expect(new TiltShiftEffect().getAttributes() & EffectAttribute.CONVOLUTION).toBeTruthy();
  });

  it('tiltshift_does_not_change_brightness_in_focus', () => {
    expect(tiltShiftBlur(0.5)).toBe(0);
    expect(tiltShiftBlur(0.5 + 0.18)).toBe(0);
    // en una pasada fusionada leería el búfer sin exposición ni tone mapping (franja más oscura/plana)
    expect(new TiltShiftEffect().getAttributes() & EffectAttribute.CONVOLUTION).toBeTruthy();
  });
});
