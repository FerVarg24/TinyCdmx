import {
  ACESFilmicToneMapping,
  DirectionalLight,
  HemisphereLight,
  PCFSoftShadowMap,
  SRGBColorSpace,
} from 'three';
import type { AppContext } from '../contracts';
import { mountStats } from '../perf/stats';
import { ATARDECER } from '../theme/palette';
import { ISLAND_NAME, adoptIntoIsland } from './city';

/** Vueltas por segundo de la isla en reposo (≈ 1 vuelta cada 2 min). */
const IDLE_SPIN = (Math.PI * 2) / 120;

export function init(ctx: AppContext): void {
  const { renderer, scene, camera } = ctx;
  mountStats();
  renderer.setClearColor(ATARDECER.background, 1);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;

  // Sol bajo de atardecer, desde el oeste-suroeste.
  const sun = new DirectionalLight(ATARDECER.sun, 3.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 1.5;
  sun.shadow.radius = 4;
  scene.add(sun, sun.target);
  scene.add(new HemisphereLight(ATARDECER.ambient, ATARDECER.ground, 0.9));

  let framed = -1;
  const frame = (radius: number): void => {
    framed = radius;
    const dist = radius * 1.9;
    camera.position.set(0, dist * 0.55, dist * 0.85);
    camera.near = Math.max(1, radius / 200);
    camera.far = radius * 20;
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    const reach = radius * 1.1;
    sun.position.set(-reach * 1.2, reach * 0.55, reach * 0.5);
    const sc = sun.shadow.camera;
    sc.left = -reach; sc.right = reach; sc.top = reach; sc.bottom = -reach;
    sc.near = 1; sc.far = reach * 4;
    sc.updateProjectionMatrix();
  };

  let last = performance.now();
  const loop = (now: number): void => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    adoptIntoIsland(scene);
    const island = scene.getObjectByName(ISLAND_NAME);
    if (island) {
      island.rotation.y += IDLE_SPIN * dt;
      const r = island.userData.radius as number | undefined;
      if (r && r !== framed) frame(r);
    }
    renderer.render(scene, camera);
  };
  renderer.setAnimationLoop(loop);
}
