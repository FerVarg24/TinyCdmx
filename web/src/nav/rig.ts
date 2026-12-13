import { type Box3, PerspectiveCamera, Vector3 } from 'three';
import type { Object3D } from 'three';
import type { EventBus, Landmark } from '../contracts';
import { type NavControl, setNavControl } from './control';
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
  /** Isla que gira con el puño. */
  island?: () => Object3D | undefined;
}

export interface Rig extends NavControl {
  /** Inclinación extra de la cámara (rad), siempre dentro de TILT_RANGE. */
  readonly tilt: number;
  /** Desplazamiento de la vista respecto al centro (m). */
  readonly panOffset: Vector3;
  /** Zoom del usuario: 0 vista de isla, 1 close-up. */
  readonly zoomLevel: number;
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
const ENTRY_FADE = 0.35;
/** Inclinación extra de cámara permitida (rad): sin ir bajo el suelo ni a cenital. */
export const TILT_RANGE = { min: -0.2, max: 0.45 };
const SPIN_DECAY = 3.5;
/** Franja (rad) donde la inclinación frena con suavidad antes del límite. */
const TILT_SOFT = 0.15;
const MAX_SPIN = 4;
/** Zona muerta del gesto: lo que no la supera es temblor de la mano y no mueve la cámara. */
const DEAD = { yaw: 0.02, tilt: 0.006, pan: 6 };

const FOCUS_ZOOM = 0.7;
const UNFOCUS_ZOOM = 0.5;
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
/** Inclinación suave: lineal en el interior y tangente hiperbólica hacia el límite. */
function softTilt(raw: number): number {
  const { min, max } = TILT_RANGE;
  if (raw > max - TILT_SOFT) return max - TILT_SOFT + TILT_SOFT * Math.tanh((raw - (max - TILT_SOFT)) / TILT_SOFT);
  if (raw < min + TILT_SOFT) return min + TILT_SOFT - TILT_SOFT * Math.tanh((min + TILT_SOFT - raw) / TILT_SOFT);
  return raw;
}

/** Franja (unidades de escena) donde el pan frena con suavidad antes del borde de la isla. */
const PAN_SOFT = ISLAND_RADIUS * 0.25;
/** Largo de pan suave: lineal en el interior y tangente hiperbólica hacia el borde. */
function softPanLen(raw: number): number {
  const knee = ISLAND_RADIUS - PAN_SOFT;
  return raw > knee ? knee + PAN_SOFT * Math.tanh((raw - knee) / PAN_SOFT) : raw;
}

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
function focusFrame(camera: PerspectiveCamera, bounds: Box3, aimY: number) {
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
  // Conserva la mirada a 45 % de la altura, pero desplaza la proyección si la
  // silueta alcanzaría la ficha. NDC +0.40 corresponde a 30 % desde arriba.
  let top = 0, bottom = 0;
  for (const dy of [min.y - aimY, max.y - aimY]) {
    for (const dz of [-radius, radius]) {
      const depth = distance * norm * norm - up * dy - back * dz;
      const ndc = (back * dy - up * dz) / depth * 0.94 / tanY;
      top = Math.max(top, ndc);
      bottom = Math.min(bottom, ndc);
    }
  }
  const scale = Math.max(1, (top - bottom) / (0.40 + 0.94));
  return { distance, scale, shift: Math.max(0, top / scale - 0.40) };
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
  let scale = 1, shift = 0, orbit = 0, focusYaw = 0, focusKey = -1;
  let tilt = 0, tiltRaw = 0, tiltView = 0, zoomT = 0, spinVel = 0;
  let userZoom = false, grabbing = false, gestureFocus = false;
  const panOffset = new Vector3();
  // Diferencia entre la mirada actual y la de la vista libre al entrar: se disipa y evita el salto de cámara.
  const viewBias = new Vector3();
  // Compensación del cambio de hito imantado: se disipa rápido.
  const switchBias = new Vector3();
  const panRaw = new Vector3();
  const held = { yaw: 0, tilt: 0, px: 0, pz: 0 };
  const resetHeld = (): void => {
    held.yaw = held.tilt = held.px = held.pz = 0;
  };
  const panView = new Vector3();
  const tilted = Math.atan2(PITCH.up, PITCH.back);
  const pitchNorm = Math.hypot(PITCH.up, PITCH.back);

  const clearUser = (): void => {
    userZoom = false;
    zoomT = 0;
    panOffset.set(0, 0, 0);
    panRaw.set(0, 0, 0);
    viewBias.set(0, 0, 0);
    switchBias.set(0, 0, 0);
  };
  const freeDist = (): number => islandDist * Math.pow((NEAR_DIST * 1.6) / islandDist, zoomT);
  const freeLook = (out: Vector3, yaw: number): Vector3 => {
    out.copy(panOffset).applyAxisAngle(Y, -yaw).multiplyScalar(zoomT);
    // El imán se suspende mientras se agarra la isla.
    if (landmarks.length > 0 && !grabbing) out.lerp(targets[index], zoomT * zoomT);
    return out;
  };
  // Girar o inclinar no cambia el encuadre: solo pan y zoom entran a la vista libre.
  const engage = (): void => {
    idleFor = 0;
    if (state === 'tour' || state === 'idle') state = 'snapped';
  };
  const engageFree = (): void => {
    engage();
    if (userZoom) return;
    userZoom = true;
    if (state === 'focused') return;
    // Continuar desde la vista actual: zoomT y la mirada salen de lo que se ve ahora.
    zoomT = clamp(Math.log(distance / islandDist) / Math.log((NEAR_DIST * 1.6) / islandDist), 0, 1);
    panOffset.set(0, 0, 0);
    panRaw.set(0, 0, 0);
    viewBias.copy(look).sub(freeLook(tmp, opts.islandYaw?.() ?? 0));
  };
  const tmp = new Vector3();
  const nearest = (): number => {
    const yaw = opts.islandYaw?.() ?? 0;
    const c = panOffset.clone().applyAxisAngle(Y, -yaw);
    let best = index, bestD = Infinity;
    targets.forEach((t, i) => {
      const d = Math.hypot(t.x - c.x, t.z - c.z);
      if (d < bestD) { bestD = d; best = i; }
    });
    return best;
  };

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
      if (grabbing) return;
      unfocusIfNeeded();
      clearUser();
      gestureFocus = false;
      goTo(index + (e.direction === 'right' ? 1 : -1));
      state = 'snapped';
    }),
    bus.on('select-landmark', (e) => {
      idleFor = 0;
      unfocusIfNeeded();
      clearUser();
      gestureFocus = false;
      goTo(e.index);
      state = 'snapped';
    }),
    bus.on('hold-open', () => {
      idleFor = 0;
      if (grabbing) return;
      if (state === 'focused' || landmarks.length === 0) return;
      clearUser();
      state = 'focused';
      bus.emit({ type: 'focus', landmarkId: landmarks[index].id });
    }),
    bus.on('demo-toggle', () => {
      tourOn = !tourOn;
      idleFor = 0;
      if (tourOn) {
        state = 'tour';
        tourClock = 0;
        bus.emit({ type: 'gesture-state', mode: 'auto-tour', hands: 0 });
      } else if (state === 'tour') {
        state = 'idle';
        bus.emit({ type: 'gesture-state', mode: 'idle', hands: 0 });
      }
      if (!tourOn) idleFor = 0;
    }),
  ];

  const rig: Rig = {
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
      if (state !== 'tour' && (state !== 'focused' || gestureFocus) && tourOn && !handPresent) {
        idleFor += dt;
        if (idleFor > opts.idleTourSeconds) {
          unfocusIfNeeded();
          clearUser();
          gestureFocus = false;
          tilt = 0;
          tiltRaw = 0;
          state = 'tour';
          tourClock = 0;
          bus.emit({ type: 'gesture-state', mode: 'auto-tour', hands: 0 });
        }
      }
      if (Math.abs(spinVel) > 1e-3) {
        const island = opts.island?.();
        if (island && !grabbing) island.rotation.y += spinVel * dt;
        // Con la mano quieta también decae: al soltar no hay empujón.
        spinVel *= Math.exp(-SPIN_DECAY * dt);
      } else spinVel = 0;
      if (grabbing) idleFor = 0;
      if (state === 'tour') {
        tourClock += dt;
        if (tourClock >= TOUR_DWELL) {
          tourClock = 0;
          goTo(index + 1);
        }
      }
      // Solo el reposo encuadra la isla completa.
      let scaleGoal = 1, shiftGoal = 0;
      const yaw = opts.islandYaw?.() ?? 0;
      let orbitGoal = 0;
      if (state !== 'focused') focusKey = -1;
      const freeView = userZoom && state !== 'focused';
      if (freeView) {
        // Vista libre: de la isla completa (zoom 0) al hito imantado (zoom 1).
        lookGoal.copy(freeLook(lookGoal, yaw)).add(viewBias).add(switchBias);
        viewBias.multiplyScalar(Math.exp(-ENTRY_FADE * dt));
        switchBias.multiplyScalar(Math.exp(-(grabbing ? SMOOTH * 4 : ENTRY_FADE) * dt));
        distGoal = freeDist();
      } else if (state !== 'idle' && landmarks.length > 0) {
        lookGoal.copy(targets[index]);
        distGoal = state === 'focused' ? NEAR_DIST : FAR_DIST;
        if (state === 'focused') {
          const bounds = opts.landmarkBounds?.(landmarks[index].id);
          if (bounds) {
            lookGoal.y = bounds.min.y + (bounds.max.y - bounds.min.y) * 0.45;
            const frame = focusFrame(camera, bounds, lookGoal.y);
            distGoal = frame.distance;
            scaleGoal = frame.scale;
            shiftGoal = frame.shift;
            // Mantener la fachada de frente y evitar que la torre vecina cruce la Latino.
            // La órbita se fija al enfocar: girar la isla orbita el hito en vez de ser perseguido.
            if (focusKey !== index) { focusKey = index; focusYaw = yaw; }
            orbitGoal = focusYaw + (landmarks[index].id === 'torre-latino' ? 0.28 : 0);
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
      worldLook.copy(look).applyAxisAngle(Y, yaw);
      orbit += Math.atan2(Math.sin(orbitGoal - orbit), Math.cos(orbitGoal - orbit)) * k;
      tiltView += (tilt - tiltView) * k;
      const a = tilted + tiltView;
      camera.position.set(0, distance * Math.sin(a) * pitchNorm, distance * Math.cos(a) * pitchNorm).applyAxisAngle(Y, orbit).add(worldLook);
      camera.lookAt(worldLook);
      if (Math.abs(scaleGoal - scale) + Math.abs(shiftGoal - shift) > 1e-6) {
        scale += (scaleGoal - scale) * k;
        shift += (shiftGoal - shift) * k;
        const w = camera.aspect;
        camera.setViewOffset(w, 1, w * (1 - scale) / 2, (1 - scale - shift * scale) / 2, w * scale, scale);
      } else if (shiftGoal === 0 && camera.view?.enabled) {
        scale = 1;
        shift = 0;
        camera.clearViewOffset();
      }
    },
    get tilt() {
      return tilt;
    },
    get panOffset() {
      return panOffset;
    },
    get zoomLevel() {
      return zoomT;
    },
    drag(rawYaw, rawTilt) {
      // Desde reposo o recorrido la vista se congela donde está; desde un hito imantado no cambia.
      if (state === 'idle' || state === 'tour') engageFree();
      else engage();
      grabbing = true;
      // El giro se aplica cuadro a cuadro (sin acumular y soltar a saltos); el temblor ya lo filtra la zona muerta del gesto.
      const dyaw = rawYaw;
      held.tilt = held.tilt + rawTilt;
      let dtilt = 0;
      if (Math.abs(held.tilt) >= DEAD.tilt) { dtilt = held.tilt; held.tilt = 0; }
      if (dyaw === 0 && dtilt === 0) return;
      const island = opts.island?.();
      if (island) island.rotation.y += dyaw;
      // La inercia solo nace de un giro deliberado: el temblor no empuja al soltar.
      if (Math.abs(dyaw) >= DEAD.yaw) spinVel = clamp(spinVel * 0.5 + dyaw * 30, -MAX_SPIN, MAX_SPIN);
      tiltRaw = clamp(tiltRaw + dtilt, TILT_RANGE.min - 3 * TILT_SOFT, TILT_RANGE.max + 3 * TILT_SOFT);
      tilt = softTilt(tiltRaw);
    },
    release() {
      grabbing = false;
      resetHeld();
    },
    pan(rawX, rawZ) {
      engageFree();
      held.px = held.px + rawX;
      held.pz = held.pz + rawZ;
      if (Math.hypot(held.px, held.pz) < DEAD.pan) return;
      const dx = held.px, dz = held.pz;
      held.px = held.pz = 0;
      panRaw.x += dx;
      panRaw.z += dz;
      const raw = Math.hypot(panRaw.x, panRaw.z);
      const cap = ISLAND_RADIUS + 3 * PAN_SOFT;
      if (raw > cap) panRaw.multiplyScalar(cap / raw);
      const len = Math.hypot(panRaw.x, panRaw.z);
      panOffset.copy(panRaw);
      if (len > 0) panOffset.multiplyScalar(softPanLen(len) / len);
    },
    zoom(delta) {
      engageFree();
      zoomT = clamp(zoomT + delta, 0, 1);
      if (state !== 'focused' && landmarks.length > 0) {
        const next = nearest();
        if (next !== index) {
          // El imán cambia de hito: compensar para que la mirada siga igual este cuadro.
          const yaw = opts.islandYaw?.() ?? 0;
          switchBias.add(freeLook(tmp, yaw));
          index = next;
          switchBias.sub(freeLook(tmp, yaw));
        }
      }
      if (state !== 'focused' && zoomT >= FOCUS_ZOOM && landmarks.length > 0) {
        state = 'focused';
        gestureFocus = true;
        bus.emit({ type: 'focus', landmarkId: landmarks[index].id });
      } else if (state === 'focused' && gestureFocus && zoomT < UNFOCUS_ZOOM) {
        gestureFocus = false;
        state = 'snapped';
        bus.emit({ type: 'unfocus' });
      }
    },
    dispose() {
      offs.forEach((off) => off());
    },
  };
  setNavControl(rig);
  return rig;
}
