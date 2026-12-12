import { Uniform } from 'three';
import { Effect, BlendFunction, EffectAttribute } from 'postprocessing';

/** Franja nítida central: 70 % de la altura (a cada lado de 0.5); el desenfoque solo vive en el 15 % superior e inferior. */
const FOCUS_HALF = 0.35;
/** Distancia al centro donde el desenfoque llega al máximo. */
const FULL_BLUR_AT = 0.5;

/** Intensidad de desenfoque 0–1 para una fila `y` en 0–1 (0 = arriba): 0 al centro, 1 en los bordes. */
export function tiltShiftBlur(y: number): number {
  const d = Math.abs(y - 0.5);
  if (d <= FOCUS_HALF) return 0;
  const t = (d - FOCUS_HALF) / (FULL_BLUR_AT - FOCUS_HALF);
  const s = Math.min(1, Math.max(0, t));
  return s * s * (3 - 2 * s);
}

/** Fuerza base del desenfoque en los bordes: sutil, look de maqueta. */
const BASE_STRENGTH = 0.4;
/** Separación entre muestras (texels) por unidad de fuerza; 4 muestras a cada lado. */
const TAP_SPREAD = 2.5;
/** Radio máximo del desenfoque en texels (en el borde del cuadro, fuerza base). */
export const MAX_BLUR_RADIUS_TEXELS = 4 * TAP_SPREAD * BASE_STRENGTH;
/** Segundos para apagar o encender el tilt-shift al enfocar un hito. */
const FADE_SECONDS = 0.4;

/** Fuerza del tilt-shift que se apaga suave con `focus` y vuelve con `unfocus`. */
export function createTiltShiftFade() {
  let focused = false;
  const fade = {
    strength: BASE_STRENGTH,
    setFocused(f: boolean): void {
      focused = f;
    },
    update(dt: number): void {
      const step = (BASE_STRENGTH * dt) / FADE_SECONDS;
      const target = focused ? 0 : BASE_STRENGTH;
      fade.strength = fade.strength < target ? Math.min(target, fade.strength + step) : Math.max(target, fade.strength - step);
    },
  };
  return fade;
}

const fragmentShader = /* glsl */ `
uniform float focusHalf;
uniform float strength;

float blurAmount(float y) {
  float d = abs(y - 0.5);
  float t = clamp((d - focusHalf) / (0.5 - focusHalf), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}

void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  // Sin geometría: ni el bloom ni la convolución deben iluminar la pared.
  if (depth >= 1.0) {
    outputColor = vec4(0.0, 0.0, 0.0, 1.0);
    return;
  }
  float amount = blurAmount(uv.y) * strength;
  if (amount <= 0.0) {
    outputColor = inputColor;
    return;
  }
  vec2 texel = 1.0 / resolution;
  vec4 sum = vec4(0.0);
  float total = 0.0;
  for (int i = -4; i <= 4; i++) {
    float w = 1.0 - abs(float(i)) / 5.0;
    sum += texture2D(inputBuffer, uv + vec2(0.0, float(i)) * texel.y * ${TAP_SPREAD.toFixed(1)} * amount) * w;
    total += w;
  }
  outputColor = vec4((sum / total).rgb, inputColor.a);
}
`;

/** Tilt-shift: desenfoque vertical que crece hacia arriba y abajo para el look de maqueta. */
export class TiltShiftEffect extends Effect {
  constructor() {
    super('TiltShiftEffect', fragmentShader, {
      attributes: EffectAttribute.CONVOLUTION | EffectAttribute.DEPTH,
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map([
        ['focusHalf', new Uniform(FOCUS_HALF)],
        ['strength', new Uniform(BASE_STRENGTH)],
      ]),
    });
  }

  private readonly fade = createTiltShiftFade();

  setFocused(focused: boolean): void {
    this.fade.setFocused(focused);
  }

  override update(_renderer: unknown, _inputBuffer: unknown, deltaTime: number): void {
    this.fade.update(deltaTime);
    this.uniforms.get('strength')!.value = this.fade.strength;
  }
}
