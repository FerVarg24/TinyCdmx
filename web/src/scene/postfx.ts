import {
  BlendFunction,
  BloomEffect,
  Effect,
  EffectComposer,
  EffectPass,
  RenderPass,
  ToneMappingEffect,
  ToneMappingMode,
} from 'postprocessing';
import { HalfFloatType, NoToneMapping, Uniform } from 'three';
import type { PerspectiveCamera, Scene, WebGLRenderer } from 'three';
// @ts-ignore n8ao no publica tipos
import { N8AOPostPass } from 'n8ao';
import type { AppContext } from '../contracts';
import { TiltShiftEffect } from './tiltshift';

export type PresetName = 'atardecer' | 'neon' | 'holo';
export interface PostfxState {
  exposure: number;
  bloom: number;
}

/** Valores base por modo; el bloom de Neón viene de `palette.ts` (NEON.bloom = 1.1). */
export const PRESETS: Record<PresetName, PostfxState> = {
  atardecer: { exposure: 1.05, bloom: 0.35 },
  neon: { exposure: 1.0, bloom: 1.1 },
  // Bloom contenido: el brillo no debe lavar el tul.
  holo: { exposure: 0.95, bloom: 0.8 },
};

export const LIMITS = { exposure: [0.5, 1.8], bloom: [0, 2.5] } as const;
/** Cada paso (±1) del evento `brightness` mueve esto. */
const STEP = { exposure: 0.1, bloom: 0.15 };

const clamp = (v: number, range: readonly number[]): number => Math.min(range[1], Math.max(range[0], v));

/** Estado puro de brillo y preset, sin WebGL (se prueba solo). */
export function createPostfxController(onChange?: (s: PostfxState) => void) {
  const state: PostfxState = { ...PRESETS.atardecer };
  const apply = (): void => onChange?.(state);
  return {
    state,
    adjustBrightness(delta: number): void {
      state.exposure = clamp(state.exposure + delta * STEP.exposure, LIMITS.exposure);
      state.bloom = clamp(state.bloom + delta * STEP.bloom, LIMITS.bloom);
      apply();
    },
    setPreset(name: PresetName): void {
      Object.assign(state, PRESETS[name]);
      apply();
    },
  };
}

/** Multiplica la luz HDR antes del tone mapping. */
class ExposureEffect extends Effect {
  constructor() {
    super('ExposureEffect', 'uniform float exposure;\nvoid mainImage(const in vec4 c, const in vec2 uv, out vec4 o) { o = vec4(c.rgb * exposure, c.a); }', {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map([['exposure', new Uniform(1)]]),
    });
  }
}

export function createComposer(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera) {
  renderer.toneMapping = NoToneMapping; // el tone mapping lo hace el composer
  const composer = new EffectComposer(renderer, { frameBufferType: HalfFloatType });
  composer.addPass(new RenderPass(scene, camera));
  const ao = new N8AOPostPass(scene, camera, renderer.domElement.width, renderer.domElement.height);
  ao.configuration.halfRes = true;
  ao.configuration.aoSamples = 8;
  ao.configuration.denoiseSamples = 4;
  ao.configuration.denoiseIterations = 1;
  ao.configuration.aoRadius = 30;
  ao.configuration.distanceFalloff = 1;
  ao.configuration.intensity = 3.2;
  composer.addPass(ao);

  const bloom = new BloomEffect({ intensity: PRESETS.atardecer.bloom, luminanceThreshold: 0.75, mipmapBlur: true });
  const exposure = new ExposureEffect();
  const tone = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });
  composer.addPass(new EffectPass(camera, bloom, exposure, tone));
  const tilt = new TiltShiftEffect();
  composer.addPass(new EffectPass(camera, tilt));

  const controller = createPostfxController((s) => {
    bloom.intensity = s.bloom;
    exposure.uniforms.get('exposure')!.value = s.exposure;
  });
  controller.setPreset('atardecer');
  return { composer, tilt, ...controller };
}

let active: ReturnType<typeof createComposer> | undefined;
/** Postproceso activo (lo usa theme.ts para `setPreset`); undefined antes de `init`. */
export const getPostfx = (): ReturnType<typeof createComposer> | undefined => active;

export function init(ctx: AppContext): void {
  const { renderer, scene, camera, bus } = ctx;
  const fx = createComposer(renderer, scene, camera);
  active = fx;
  bus.on('focus', () => fx.tilt.setFocused(true));
  bus.on('unfocus', () => fx.tilt.setFocused(false));
  bus.on('brightness', (e) => fx.adjustBrightness(e.delta));
  // El bucle de renderer.ts llama renderer.render: lo redirigimos al composer.
  const baseRender = renderer.render.bind(renderer);
  let inside = false;
  renderer.render = (s, c) => {
    if (inside) return baseRender(s, c);
    inside = true;
    try {
      fx.composer.render();
    } finally {
      inside = false;
    }
  };
  const resize = (): void => {
    const el = renderer.domElement;
    fx.composer.setSize(el.clientWidth || el.width, el.clientHeight || el.height, false);
  };
  window.addEventListener('resize', resize);
  window.addEventListener('tcx:layout-changed', resize);
  resize();
}
