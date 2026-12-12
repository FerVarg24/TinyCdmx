import { PerspectiveCamera, Vector3 } from 'three';
import type { EventBus, Landmark } from '../contracts';

export type NavState = 'idle' | 'tour' | 'snapped' | 'focused';

export interface RigOptions {
  camera: PerspectiveCamera;
  bus: EventBus;
  landmarks: Landmark[];
  idleTourSeconds: number;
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
export const FAR_DIST = 420;
export const NEAR_DIST = 140;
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

export function createRig(opts: RigOptions): Rig {
  const { camera, bus, landmarks } = opts;
  const targets = landmarks.map(landmarkPosition);
  let state: NavState = 'idle';
  let index = 0;
  let idleFor = 0;
  let tourClock = 0;
  let tourOn = true;
  let handPresent = false;
  let distance = FAR_DIST;
  let distGoal = FAR_DIST;
  const look = targets[0]?.clone() ?? new Vector3();
  const lookGoal = look.clone();

  const goTo = (i: number): void => {
    const n = landmarks.length;
    if (n === 0) return;
    index = ((i % n) + n) % n;
    lookGoal.copy(targets[index]);
  };
  const unfocusIfNeeded = (): void => {
    if (state === 'focused') {
      bus.emit({ type: 'unfocus' });
      distGoal = FAR_DIST;
    }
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
      distGoal = NEAR_DIST;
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
      const k = 1 - Math.exp(-SMOOTH * dt);
      look.lerp(lookGoal, k);
      distance += (distGoal - distance) * k;
      camera.position.set(look.x, distance * 0.55, look.z + distance * 0.85);
      camera.lookAt(look);
    },
    dispose() {
      offs.forEach((off) => off());
    },
  };
}
