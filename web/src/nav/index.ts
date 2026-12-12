import type { AppContext } from '../contracts';
import { ISLAND_NAME } from '../scene/city';
import { createRig } from './rig';

export function init(ctx: AppContext): void {
  const rig = createRig({
    camera: ctx.camera,
    bus: ctx.bus,
    landmarks: ctx.landmarks,
    idleTourSeconds: ctx.config.idleTourSeconds,
    islandYaw: () => ctx.scene.getObjectByName(ISLAND_NAME)?.rotation.y ?? 0,
    landmarkBounds: id => ctx.scene.getObjectByName(`landmark:${id}`)?.userData.bounds,
  });
  if (typeof requestAnimationFrame !== 'function') return;
  let last = performance.now();
  const tick = (now: number): void => {
    rig.update(Math.min(0.1, (now - last) / 1000));
    last = now;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
