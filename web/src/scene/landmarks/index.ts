import { CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, Object3D, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { AppContext, Landmark } from '../../contracts';
import { ATARDECER } from '../../theme/palette';
import { CLAY_COLOR, buildProcedural, clayMaterial } from './procedural';

export { CLAY_COLOR };

export interface GlbLoader {
  loadAsync(url: string): Promise<{ scene: Object3D }>;
}

/** Origen local: el Zócalo (igual que web/scripts/osm-lib.mjs). */
const ORIGIN = { lat: 19.4326, lon: -99.1332 };
const EARTH_R = 6371008.8;
const RING_RADIUS = 70;

/** lon/lat → metros locales (x este, y norte), origen en el Zócalo. */
export function projectLonLat(lon: number, lat: number): [number, number] {
  const rad = Math.PI / 180;
  return [
    (lon - ORIGIN.lon) * rad * EARTH_R * Math.cos(ORIGIN.lat * rad),
    (lat - ORIGIN.lat) * rad * EARTH_R,
  ];
}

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
  try {
    const gltf = await loader.loadAsync(glbUrl(l));
    applyClay(gltf.scene);
    g.add(gltf.scene);
    g.userData.source = 'glb';
  } catch {
    g.add(buildProcedural(l.id));
    g.userData.source = 'procedural';
  }
  const ring = new Mesh(
    new CylinderGeometry(RING_RADIUS, RING_RADIUS, 1.5, 48, 1, true),
    new MeshBasicMaterial({ color: ATARDECER.ring, side: DoubleSide, transparent: true, opacity: 0.85 }),
  );
  ring.name = `ring:${l.id}`;
  ring.position.y = 0.75;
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
  const light = (id: string | undefined) => {
    for (const l of ctx.landmarks) {
      const r = ring(l.id);
      if (r) r.visible = l.id === id;
    }
  };
  let focused: string | undefined;

  ctx.bus.on('focus', (e) => {
    focused = e.landmarkId;
    light(focused);
  });
  ctx.bus.on('unfocus', () => {
    focused = undefined;
    light(undefined);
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
