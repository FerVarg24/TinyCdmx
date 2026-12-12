import { type Box3, PerspectiveCamera, Vector3 } from 'three';
import type { EventBus, Landmark } from '../contracts';
import { ISLAND_CENTER, ISLAND_RADIUS, SLAB_DEPTH, projectLonLat } from '../scene/city';

export type NavState = 'idle' | 'tour' | 'snapped' | 'focused';

export interface RigOptions {
  camera: PerspectiveCamera;
  bus: EventBus;
  landmarks: Landmark[];
  idleTourSeconds: number;
  /** Giro actual de la isla (rad); los hitos giran con ella. */
  islandYaw?: () => number;
  landmarkBounds?: (id: string) => Box3 | undefined;
}

export interface Rig {
  readonly state: NavState;
  readonly index: number;
  /** Distancia actual cámara-hito (m). */
  readonly distance: number;
  update(dt: number): void;
  dispose(): void;
}

export const FAR_DIST = 1400;
export const NEAR_DIST = 260;
const TOUR_DWELL = 6;
const SMOOTH = 3.2;

/** lon/lat → posición de escena (x este, z sur), y = 0. */
export function landmarkPosition(l: Landmark): Vector3 {
  const [x, y] = projectLonLat(l.lon, l.lat);
  return new Vector3(x, 0, -y);
}

/** Margen negro mínimo por lado (fracción del cuadro) con la isla completa a la vista. */
export const ISLAND_MARGIN = 0.05;
const ISLAND_SKYLINE = 250;
const PITCH = { up: 0.40, back: 0.92 };

/** Ajusta el cilindro envolvente del modelo en cualquier orientación, con 3 % de margen. */
function focusDistance(camera: PerspectiveCamera, bounds: Box3, aimY: number): number {
  const { min, max } = bounds;
  const radius = Math.hypot(Math.max(-min.x, max.x), Math.max(-min.z, max.z));
  const tanY = 0.94 * Math.tan(camera.getEffectiveFOV() * Math.PI / 360);
  const tanX = tanY * camera.aspect;
  const { up, back } = PITCH;
  const norm = Math.hypot(up, back);
  let distance = NEAR_DIST;
  for (const dy of [min.y - aimY, max.y - aimY]) {
    for (const dz of [-radius, radius]) {
      // Profundidad y altura proyectadas sobre los ejes de la cámara inclinada.
      const depth = (up * dy + back * dz) / norm;
      const vertical = Math.abs(back * dy - up * dz) / norm;
      const clearance = Math.max(vertical / tanY, radius / tanX);
      distance = Math.max(distance, (depth + clearance) / norm);
    }
  }
  return distance;
}

/** Distancia de la cámara de reposo a la que la isla cabe con `ISLAND_MARGIN` por lado. */
export function islandDistance(camera: PerspectiveCamera, margin = ISLAND_MARGIN): number {
  const probe = new PerspectiveCamera(camera.fov, camera.aspect, 1, 1e7);
  const pts: Vector3[] = [];
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    for (const y of [-SLAB_DEPTH, 0, ISLAND_SKYLINE]) {
      pts.push(new Vector3(Math.cos(a) * ISLAND_RADIUS, y, Math.sin(a) * ISLAND_RADIUS));
    }
  }
  const limit = 1 - 2 * margin;
  const fits = (d: number): boolean => {
    probe.position.set(0, d * PITCH.up, d * PITCH.back);
    probe.lookAt(0, 0, 0);
    probe.updateMatrixWorld(true);
    probe.updateProjectionMatrix();
    return pts.every((p) => {
      const q = p.clone().project(probe);
      return Math.abs(q.x) <= limit && Math.abs(q.y) <= limit;
    });
  };
  let lo = ISLAND_RADIUS;
  let hi = ISLAND_RADIUS * 64;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) hi = mid;
    else lo = mid;
  }
  return hi;
}

export function createRig(opts: RigOptions): Rig {
  const { camera, bus, landmarks } = opts;
  const pivot = new Vector3(ISLAND_CENTER.x, 0, ISLAND_CENTER.z);
  const targets = landmarks.map(l => landmarkPosition(l).sub(pivot));
  let state: NavState = 'idle';
  let index = 0;
  let idleFor = 0;
  let tourClock = 0;
  let tourOn = true;
  let handPresent = false;
  const islandDist = islandDistance(camera);
  let distance = islandDist;
  let distGoal = islandDist;
  const look = new Vector3();
  const lookGoal = new Vector3();
  const Y = new Vector3(0, 1, 0);
  const worldLook = new Vector3();

  const goTo = (i: number): void => {
    const n = landmarks.length;
    if (n === 0) return;
    index = ((i % n) + n) % n;
  };
  const unfocusIfNeeded = (): void => {
    if (state === 'focused') bus.emit({ type: 'unfocus' });
  };

  const offs = [
    bus.on('hand-detected', () => {
      idleFor = 0;
      handPresent = true;
      if (state === 'tour' || state === 'idle') state = 'snapped';
    }),
    bus.on('hand-lost', () => {
      idleFor = 0;
      handPresent = false;
    }),
    bus.on('swipe', (e) => {
      idleFor = 0;
      unfocusIfNeeded();
      goTo(index + (e.direction === 'right' ? 1 : -1));
      state = 'snapped';
    }),
    bus.on('hold-open', () => {
      idleFor = 0;
      if (state === 'focused' || landmarks.length === 0) return;
      state = 'focused';
      bus.emit({ type: 'focus', landmarkId: landmarks[index].id });
    }),
    bus.on('demo-toggle', () => {
      tourOn = !tourOn;
      idleFor = 0;
      if (tourOn) {
        state = 'tour';
        tourClock = 0;
      } else if (state === 'tour') state = 'idle';
      if (!tourOn) idleFor = 0;
    }),
  ];

  return {
    get state() {
      return state;
    },
    get index() {
      return index;
    },
    get distance() {
      return distance;
    },
    update(dt) {
      if (state !== 'tour' && state !== 'focused' && tourOn && !handPresent) {
        idleFor += dt;
        if (idleFor > opts.idleTourSeconds) {
          state = 'tour';
          tourClock = 0;
        }
      }
      if (state === 'tour') {
        tourClock += dt;
        if (tourClock >= TOUR_DWELL) {
          tourClock = 0;
          goTo(index + 1);
        }
      }
      // Solo el reposo encuadra la isla completa.
      if (state !== 'idle' && landmarks.length > 0) {
        lookGoal.copy(targets[index]);
        distGoal = state === 'focused' ? NEAR_DIST : FAR_DIST;
        if (state === 'focused') {
          const bounds = opts.landmarkBounds?.(landmarks[index].id);
          if (bounds) {
            lookGoal.y = bounds.min.y + (bounds.max.y - bounds.min.y) * 0.45;
            distGoal = focusDistance(camera, bounds, lookGoal.y);
          }
        }
      } else {
        lookGoal.set(0, 0, 0);
        distGoal = islandDist;
      }
      const k = 1 - Math.exp(-SMOOTH * dt);
      look.lerp(lookGoal, k);
      distance += (distGoal - distance) * k;
      // Interpolar en la isla para no arrastrar la mirada detrás del hito al girar.
      worldLook.copy(look).applyAxisAngle(Y, opts.islandYaw?.() ?? 0);
      camera.position.set(worldLook.x, worldLook.y + distance * PITCH.up, worldLook.z + distance * PITCH.back);
      camera.lookAt(worldLook);
    },
    dispose() {
      offs.forEach((off) => off());
    },
  };
}
