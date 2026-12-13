// Look Holograma: materiales y base de mesa holográfica. No toca city.ts: recorre la escena y encadena onBeforeCompile.
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, Group, InstancedMesh, LineBasicMaterial,
  LineSegments, Material, Mesh, MeshBasicMaterial, MeshStandardMaterial, Points, PointsMaterial, RingGeometry, type Object3D, type Scene,
} from 'three';
import { HOLO } from '../theme/palette';

export type HoloKind = 'building' | 'park' | 'water';

/** Uniformes compartidos por todos los materiales parcheados: uHoloMix=0 deja Atardecer y Neón idénticos. */
export const holoUniforms = {
  uHoloMix: { value: 0 },
  uHoloTime: { value: 0 },
  uHoloFlicker: { value: 1 },
};

const BASE_NAME = 'holo-base';
const PARTICLES = 420;
const BEAM_BASE_RADIUS = 4600;

const hash = (n: number): number => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Interferencia ocasional: ~45 % de ventanas de 4 s tienen un parpadeo de 0.24 s con caída máxima de 25 %. */
export function flickerFactor(t: number, reduced: boolean): number {
  if (reduced) return 1;
  const cell = Math.floor(t / 4);
  const phase = t / 4 - cell;
  if (hash(cell) > 0.45 || phase > 0.06) return 1;
  return 1 - 0.25 * Math.abs(Math.sin((phase / 0.06) * Math.PI * 5));
}

export const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const col = (c: string): string => {
  const k = new Color(c);
  return `vec3(${k.r.toFixed(3)}, ${k.g.toFixed(3)}, ${k.b.toFixed(3)})`;
};

const BODY = col(HOLO.building.base);
const EDGE = col(HOLO.road);

/** Código que se inyecta tras `dithering_fragment`; mezcla con el color original según uHoloMix. */
const KIND_GLSL: Record<HoloKind, string> = {
  building: `
  vec3 holoN = normalize(normal);
  float fresnel = pow(1.0 - clamp(abs(dot(holoN, normalize(vViewPosition))), 0.0, 1.0), 2.2);
  float scanline = 0.5 + 0.5 * sin(gl_FragCoord.y * 1.7 - uHoloTime * 2.6);
  float sweep = smoothstep(0.97, 1.0, sin(gl_FragCoord.y * 0.011 - uHoloTime * 0.55));
  float holoLum = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
  vec3 holoCol = (${BODY} * (0.45 + holoLum * 0.9) + ${EDGE} * fresnel * 1.1 + vec3(1.0) * sweep * 0.22) * (0.8 + 0.2 * scanline) * uHoloFlicker;
  float holoA = clamp(0.3 + fresnel * 0.6, 0.0, 1.0);`,
  park: `
  float scanline = 0.5 + 0.5 * sin(gl_FragCoord.y * 1.7 - uHoloTime * 2.6);
  float dots = step(0.55, fract(gl_FragCoord.x / 5.0)) * step(0.55, fract(gl_FragCoord.y / 5.0));
  vec3 holoCol = ${EDGE} * dots * 0.55 * (0.8 + 0.2 * scanline) * uHoloFlicker;
  float holoA = 1.0;`,
  water: `
  float scanline = 0.5 + 0.5 * sin(gl_FragCoord.y * 1.7 - uHoloTime * 2.6);
  float lines = step(0.6, fract(gl_FragCoord.y / 6.0 - uHoloTime * 0.05));
  vec3 holoCol = ${EDGE} * lines * 0.5 * (0.8 + 0.2 * scanline) * uHoloFlicker;
  float holoA = 1.0;`,
};

/** Encadena (sin pisar) el onBeforeCompile existente, p. ej. el recorte de isla de city.ts. Idempotente. */
export function patchHoloMaterial(mat: Material, kind: HoloKind): void {
  if (mat.userData.holoPatched) return;
  mat.userData.holoPatched = true;
  const prior = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    prior?.call(mat, shader, renderer);
    Object.assign(shader.uniforms, holoUniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform float uHoloMix;\nuniform float uHoloTime;\nuniform float uHoloFlicker;\nvoid main() {')
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>\n{${KIND_GLSL[kind]}\n  gl_FragColor = vec4(mix(gl_FragColor.rgb, holoCol, uHoloMix), mix(gl_FragColor.a, holoA, uHoloMix));\n}`);
  };
  const key = mat.customProgramCacheKey.bind(mat);
  mat.customProgramCacheKey = () => `${key()}|holo:${kind}`;
  mat.needsUpdate = true;
}

/** Estado original de cada material/objeto tocado por el tema, para volver idénticos a Atardecer/Neón. */
const saved = new WeakMap<object, () => void>();

function remember(key: object, restore: () => void): void {
  if (!saved.has(key)) saved.set(key, restore);
}

const asStandard = (m: Material | Material[]): MeshStandardMaterial | undefined => {
  const one = Array.isArray(m) ? m[0] : m;
  return one instanceof MeshStandardMaterial || (one as unknown as { isMeshLambertMaterial?: boolean } | undefined)?.isMeshLambertMaterial ? (one as MeshStandardMaterial) : undefined;
};

/** Base de mesa: anillo emisivo en el canto, retícula radial, haz desde abajo y partículas finas. */
export function buildHoloBase(radius = BEAM_BASE_RADIUS): Group {
  const g = new Group();
  g.name = BASE_NAME;
  const ring = new Mesh(
    new RingGeometry(radius - 26, radius + 26, 192),
    new MeshBasicMaterial({ color: HOLO.ring, side: DoubleSide, toneMapped: false }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 3;
  ring.name = 'holo-ring';
  const rim = new Mesh(
    new RingGeometry(radius - 140, radius - 26, 192),
    new MeshBasicMaterial({ color: HOLO.road, side: DoubleSide, transparent: true, opacity: 0.25, blending: AdditiveBlending, depthWrite: false }),
  );
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = 2.5;

  // Retícula radial tenue: círculos concéntricos y radios.
  const pts: number[] = [];
  const rings = 8, spokes = 36, seg = 96;
  for (let r = 1; r <= rings; r++) {
    const rr = (radius * r) / rings;
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2, b = ((i + 1) / seg) * Math.PI * 2;
      pts.push(Math.cos(a) * rr, 0, Math.sin(a) * rr, Math.cos(b) * rr, 0, Math.sin(b) * rr);
    }
  }
  for (let s = 0; s < spokes; s++) {
    const a = (s / spokes) * Math.PI * 2;
    pts.push(0, 0, 0, Math.cos(a) * radius, 0, Math.sin(a) * radius);
  }
  const gridGeo = new BufferGeometry();
  gridGeo.setAttribute('position', new BufferAttribute(new Float32Array(pts), 3));
  const grid = new LineSegments(gridGeo, new LineBasicMaterial({ color: HOLO.road, transparent: true, opacity: 0.16, depthWrite: false, blending: AdditiveBlending }));
  grid.position.y = 1.5;
  grid.name = 'holo-grid';

  // Haz suave desde abajo: cono abierto aditivo.
  const beam = new Mesh(
    new CylinderGeometry(radius * 0.96, radius * 0.35, 2600, 64, 1, true),
    new MeshBasicMaterial({ color: HOLO.road, transparent: true, opacity: 0.07, side: DoubleSide, blending: AdditiveBlending, depthWrite: false }),
  );
  beam.position.y = -1450;
  beam.name = 'holo-beam';

  // Partículas finas flotando.
  const pos = new Float32Array(PARTICLES * 3);
  for (let i = 0; i < PARTICLES; i++) {
    const a = hash(i) * Math.PI * 2, r = Math.sqrt(hash(i + 999)) * radius * 0.95;
    pos.set([Math.cos(a) * r, 30 + hash(i + 4242) * 1400, Math.sin(a) * r], i * 3);
  }
  const pGeo = new BufferGeometry();
  pGeo.setAttribute('position', new BufferAttribute(pos, 3));
  const particles = new Points(pGeo, new PointsMaterial({ color: HOLO.traffic, size: 9, transparent: true, opacity: 0.55, depthWrite: false, blending: AdditiveBlending }));
  particles.name = 'holo-particles';
  g.add(grid, ring, rim, beam, particles);
  return g;
}

/** Aplica o retira el look sobre materiales de la escena. Idempotente. */
export function syncHolo(scene: Scene, on: boolean, radius?: number): void {
  holoUniforms.uHoloMix.value = on ? 1 : 0;
  let base = scene.getObjectByName(BASE_NAME);
  if (on && !base) {
    base = buildHoloBase(radius);
    scene.add(base);
  }
  if (base) base.visible = on;

  scene.traverse((o: Object3D) => {
    if (o.name === BASE_NAME || o.parent?.name === BASE_NAME) return;
    if (o instanceof Mesh && !(o instanceof InstancedMesh && o.name === 'trees')) {
      const std = asStandard(o.material);
      if (!std) return;
      const kind: HoloKind | undefined = o.name === 'buildings' ? 'building' : o.name === 'parks' ? 'park' : o.name === 'water' ? 'water' : undefined;
      if (kind) {
        patchHoloMaterial(std, kind);
        remember(std, ((t, d) => () => { std.transparent = t; std.depthWrite = d; })(std.transparent, std.depthWrite));
        if (!on) saved.get(std)?.();
        else if (kind === 'building') {
          std.transparent = true;
          std.depthWrite = true;
        }
        std.needsUpdate = true;
      }
      return;
    }
    if (o.name === 'trees' && o instanceof InstancedMesh) {
      const std = asStandard(o.material);
      if (!std) return;
      remember(std, ((c) => () => std.color.copy(c))(std.color.clone()));
      if (on) std.color.set(HOLO.tree);
      else saved.get(std)?.();
      return;
    }
    if (o instanceof Points && o.name.startsWith('traffic:')) {
      const m = o.material as PointsMaterial;
      remember(m, ((c) => () => m.color.copy(c))(m.color.clone()));
      if (on) m.color.set(HOLO.traffic);
      else saved.get(m)?.();
    }
  });
}

/** Reloj del holograma (scanlines y parpadeo); devuelve la función que lo detiene. */
export function startHoloClock(reduced: () => boolean = prefersReducedMotion): () => void {
  if (typeof requestAnimationFrame !== 'function') return () => {};
  let stop = false;
  const t0 = performance.now();
  const tick = (now: number): void => {
    if (stop) return;
    const t = (now - t0) / 1000;
    const r = reduced();
    holoUniforms.uHoloTime.value = r ? 0 : t;
    holoUniforms.uHoloFlicker.value = flickerFactor(t, r);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return () => { stop = true; };
}
