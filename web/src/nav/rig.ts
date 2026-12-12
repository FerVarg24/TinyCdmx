import { PerspectiveCamera, Vector3 } from 'three';
import type { EventBus, Landmark } from '../contracts';
import { ISLAND_CENTER, ISLAND_RADIUS, SLAB_DEPTH } from '../scene/city';

export type NavState = 'idle' | 'tour' | 'snapped' | 'focused';

export interface RigOptions {
  camera: PerspectiveCamera;
  bus: EventBus;
  landmarks: Landmark[];
  idleTourSeconds: number;
  /** Giro actual de la isla (rad); los hitos giran con ella. */
  islandYaw?: () => number;
}

export interface Rig {
  readonly state: NavState;
  readonly index: number;
  /** Distancia actual cámara-hito (m). */
  readonly distance: number;
  update(dt: number): void;
  dispose(): void;
}

const ORIGIN = { lat: 19.4326, lon: -99.1332 };
const EARTH_R = 6371008.8;
export const FAR_DIST = 1400;
export const NEAR_DIST = 260;
const TOUR_DWELL = 6;
const SMOOTH = 3.2;

/** lon/lat → posición de escena (x este, z sur), y = 0. */
export function landmarkPosition(l: Landmark): Vector3 {
  const rad = Math.PI / 180;
  return new Vector3(
    (l.lon - ORIGIN.lon) * rad * EARTH_R * Math.cos(ORIGIN.lat * rad),
    0,
    -(l.lat - ORIGIN.lat) * rad * EARTH_R,
  );
}

/** Margen negro mínimo por lado (fracción del cuadro) con la isla completa a la vista. */
export const ISLAND_MARGIN = 0.05;
const ISLAND_SKYLINE = 250;
const PITCH = { up: 0.40, back: 0.92 };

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
  const targets = landmarks.map(landmarkPosition);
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

  /** Hito en el mundo: la isla está centrada en el origen y gira sobre él. */
  const landmarkWorld = (i: number, out: Vector3): Vector3 =>
    out
      .copy(targets[i])
      .sub(new Vector3(ISLAND_CENTER.x, 0, ISLAND_CENTER.z))
      .applyAxisAngle(Y, opts.islandYaw?.() ?? 0);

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
        landmarkWorld(index, lookGoal);
        distGoal = state === 'focused' ? NEAR_DIST : FAR_DIST;
      } else {
        lookGoal.set(0, 0, 0);
        distGoal = islandDist;
      }
      const k = 1 - Math.exp(-SMOOTH * dt);
      look.lerp(lookGoal, k);
      distance += (distGoal - distance) * k;
      camera.position.set(look.x, distance * PITCH.up, look.z + distance * PITCH.back);
      camera.lookAt(look);
    },
    dispose() {
      offs.forEach((off) => off());
    },
  };
}
