import { Uniform } from 'three';
import { Effect, BlendFunction, EffectAttribute } from 'postprocessing';

/** Franja nítida central (fracción de la altura, a cada lado de 0.5). */
const FOCUS_HALF = 0.18;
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
    sum += texture2D(inputBuffer, uv + vec2(0.0, float(i)) * texel.y * 2.5 * amount) * w;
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
        ['strength', new Uniform(1)],
      ]),
    });
  }
}
