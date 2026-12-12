import { Box3, RingGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, Object3D, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { AppContext, Landmark } from '../../contracts';
import { ATARDECER, NEON } from '../../theme/palette';
import { projectLonLat } from '../city';
import { buildBeam, tintBeam } from './beam';
import { CLAY_COLOR, buildProcedural, clayMaterial } from './procedural';

export { CLAY_COLOR, projectLonLat };

export interface GlbLoader {
  loadAsync(url: string): Promise<{ scene: Object3D }>;
}

const RING_RADIUS = 70;
const RING_WIDTH = 6;
const RING_MARGIN = 10;

function glbUrl(l: Landmark): string {
  return l.glb ?? `/models/landmarks/${l.id}.glb`;
}

function applyClay(root: Object3D): void {
  root.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh) return;
    const old = Array.isArray(m.material) ? m.material : [m.material];
    m.material = clayMaterial();
    old.forEach((mat) => mat.dispose());
    m.castShadow = true;
    m.receiveShadow = true;
  });
}

async function buildOne(l: Landmark, loader: GlbLoader): Promise<Group> {
  const g = new Group();
  g.name = `landmark:${l.id}`;
  const [x, y] = projectLonLat(l.lon, l.lat);
  g.position.set(x, 0, -y);
  let model: Object3D;
  try {
    const gltf = await loader.loadAsync(glbUrl(l));
    applyClay(gltf.scene);
    model = gltf.scene;
    g.userData.source = 'glb';
  } catch {
    model = buildProcedural(l.id);
    g.userData.source = 'procedural';
  }
  model.scale.multiplyScalar(1.5);
  // Límites locales ya escalados, sin el anillo ni la traslación de la isla.
  const b = new Box3().setFromObject(model);
  if (!b.isEmpty()) g.userData.bounds = b;
  g.add(model);
  // El anillo rodea la base del modelo: si fuera menor, el cerro o el basamento lo taparían.
  const half = Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z);
  const radius = Number.isFinite(half) ? Math.max(RING_RADIUS, half + RING_MARGIN) : RING_RADIUS;
  const ring = new Mesh(
    new RingGeometry(radius - RING_WIDTH, radius, 96),
    new MeshBasicMaterial({ color: ATARDECER.ring, side: DoubleSide, transparent: true, opacity: 0.85,
      depthTest: false, depthWrite: false }),
  );
  ring.name = `ring:${l.id}`;
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 1;
  ring.renderOrder = 1000;
  ring.visible = false;
  g.add(ring);
  return g;
}

export async function buildLandmarkGroup(landmarks: Landmark[], loader: GlbLoader = new GLTFLoader()): Promise<Group> {
  const root = new Group();
  root.name = 'landmarks';
  root.add(...(await Promise.all(landmarks.map((l) => buildOne(l, loader)))));
  return root;
}

/** Hito más cercano (en el plano del suelo) al punto de mundo (x, z). */
export function nearestLandmark(landmarks: Landmark[], x: number, z: number): Landmark | undefined {
  let best: Landmark | undefined;
  let bestD = Infinity;
  for (const l of landmarks) {
    const [lx, ly] = projectLonLat(l.lon, l.lat);
    const d = (lx - x) ** 2 + (-ly - z) ** 2;
    if (d < bestD) {
      bestD = d;
      best = l;
    }
  }
  return best;
}

export async function init(ctx: AppContext, loader: GlbLoader = new GLTFLoader()): Promise<void> {
  const root = await buildLandmarkGroup(ctx.landmarks, loader);
  ctx.scene.add(root);
  const ring = (id: string) => root.getObjectByName(`ring:${id}`);
  // Los haces cuelgan de la escena, no del grupo de hitos: así `root` sólo contiene los modelos y sus anillos.
  const beams = new Group();
  beams.name = 'landmark-beams';
  for (const l of ctx.landmarks) {
    const b = buildBeam(l.id);
    const [x, y] = projectLonLat(l.lon, l.lat);
    b.position.set(x, b.position.y, -y);
    beams.add(b);
  }
  ctx.scene.add(beams);
  const beam = (id: string) => beams.getObjectByName(`beam:${id}`);
  const light = (id: string | undefined) => {
    for (const l of ctx.landmarks) {
      const r = ring(l.id);
      if (r) r.visible = l.id === id;
    }
  };
  // El haz sólo marca el hito enfocado, no el que la mano apenas sobrevuela.
  const shine = (id: string | undefined) => {
    for (const l of ctx.landmarks) {
      const b = beam(l.id);
      if (b) b.visible = l.id === id;
    }
  };
  let neon = false;
  ctx.bus.on('theme-toggle', () => {
    neon = !neon;
    for (const l of ctx.landmarks) {
      const b = beam(l.id);
      if (b) tintBeam(b as Mesh, neon);
      const r = ring(l.id) as Mesh | null;
      if (r) (r.material as MeshBasicMaterial).color.set((neon ? NEON : ATARDECER).ring);
    }
  });
  let focused: string | undefined;

  ctx.bus.on('focus', (e) => {
    focused = e.landmarkId;
    light(focused);
    shine(focused);
  });
  ctx.bus.on('unfocus', () => {
    focused = undefined;
    light(undefined);
    shine(undefined);
  });
  ctx.bus.on('hand-detected', () => {
    if (focused) return;
    // Punto del suelo (y = 0) al que mira la cámara.
    const cam = ctx.camera;
    cam.updateMatrixWorld(true);
    const origin = cam.getWorldPosition(new Vector3());
    const dir = cam.getWorldDirection(new Vector3());
    const t = dir.y < -1e-6 ? -origin.y / dir.y : 0;
    const hit = origin.addScaledVector(dir, t);
    light(nearestLandmark(ctx.landmarks, hit.x, hit.z)?.id);
  });
  ctx.bus.on('hand-lost', () => {
    if (!focused) light(undefined);
  });
}
