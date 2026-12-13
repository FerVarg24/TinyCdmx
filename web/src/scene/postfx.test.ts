import { describe, expect, it } from 'vitest';
import { createPostfxController, PRESETS } from './postfx';
import { EffectAttribute } from 'postprocessing';
import { TiltShiftEffect, tiltShiftBlur, MAX_BLUR_RADIUS_TEXELS, createTiltShiftFade } from './tiltshift';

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
  it('sharp_band_covers_70_percent_of_height', () => {
    let sharp = 0;
    for (let i = 0; i < 1000; i++) if (tiltShiftBlur((i + 0.5) / 1000) === 0) sharp++;
    expect(sharp / 1000).toBeGreaterThanOrEqual(0.7);
    expect(tiltShiftBlur(0.5 - 0.35 + 0.01)).toBe(0);
    expect(tiltShiftBlur(0.01)).toBeGreaterThan(0.5);
  });

  it('edge_blur_radius_is_small', () => {
    expect(MAX_BLUR_RADIUS_TEXELS).toBeLessThanOrEqual(6);
    expect(MAX_BLUR_RADIUS_TEXELS).toBeGreaterThan(0);
  });

  it('tiltshift_turns_off_on_focus_and_back_on_unfocus', () => {
    const fade = createTiltShiftFade();
    const base = fade.strength;
    expect(base).toBeGreaterThan(0);
    fade.setFocused(true);
    fade.update(0.1);
    expect(fade.strength).toBeLessThan(base);
    expect(fade.strength).toBeGreaterThan(0);
    for (let i = 0; i < 100; i++) fade.update(0.1);
    expect(fade.strength).toBe(0);
    fade.setFocused(false);
    for (let i = 0; i < 100; i++) fade.update(0.1);
    expect(fade.strength).toBeCloseTo(base);
  });
});

describe('composer (rendimiento)', () => {
  it('composer_uses_half_res_ao_and_merged_passes', async () => {
    const { createComposer } = await import('./postfx');
    const { PerspectiveCamera, Scene } = await import('three');
    const canvas = { width: 640, height: 360, clientWidth: 640, clientHeight: 360 };
    const renderer = {
      domElement: canvas,
      toneMapping: 0,
      capabilities: { isWebGL2: true },
      getContext: () => ({ getContextAttributes: () => ({ alpha: false }) }),
      getSize: (v: { set(x: number, y: number): void }) => v.set(640, 360),
      getDrawingBufferSize: (v: { set(x: number, y: number): void }) => v.set(640, 360),
      getPixelRatio: () => 1,
      getRenderTarget: () => null,
      setRenderTarget: () => {},
      setSize: () => {},
      setPixelRatio: () => {},
      dispose: () => {},
      info: { autoReset: true },
      extensions: { has: () => true, get: () => ({}) },
    };
    const fx = createComposer(renderer as never, new Scene(), new PerspectiveCamera());
    const ao = (fx.composer.passes as unknown as { configuration?: Record<string, number | boolean> }[]).find((p) => p.configuration && 'halfRes' in p.configuration)!;
    expect(ao.configuration!.halfRes).toBe(true);
    expect(ao.configuration!.aoSamples as number).toBeLessThan(16);
    expect(ao.configuration!.denoiseSamples as number).toBeLessThan(8);
    // Escena, AO, bloom+exposición+tone mapping fusionados y tilt-shift (convolución: pasada propia).
    expect(fx.composer.passes.length).toBe(4);
  });
});
