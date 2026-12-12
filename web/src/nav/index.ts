import type { AppContext } from '../contracts';
import { ISLAND_NAME } from '../scene/city';
import { type Rig, createRig } from './rig';

export function init(ctx: AppContext): void {
  const rig = createRig({
    island: () => ctx.scene.getObjectByName(ISLAND_NAME) ?? undefined,
    camera: ctx.camera,
    bus: ctx.bus,
    landmarks: ctx.landmarks,
    idleTourSeconds: ctx.config.idleTourSeconds,
    islandYaw: () => ctx.scene.getObjectByName(ISLAND_NAME)?.rotation.y ?? 0,
    landmarkBounds: id => ctx.scene.getObjectByName(`landmark:${id}`)?.userData.bounds,
  });
  bindMouse(ctx.renderer.domElement, rig);
  if (typeof requestAnimationFrame !== 'function') return;
  let last = performance.now();
  const tick = (now: number): void => {
    rig.update(Math.min(0.1, (now - last) / 1000));
    last = now;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/** Respaldo sin cámara: arrastrar gira e inclina, la rueda hace zoom (todo acotado por el rig). */
function bindMouse(el: HTMLElement | undefined, rig: Rig): void {
  if (!el?.addEventListener) return;
  let last: { x: number; y: number } | null = null;
  el.addEventListener('pointerdown', (e) => {
    last = { x: e.clientX, y: e.clientY };
  });
  window.addEventListener('pointermove', (e) => {
    if (!last) return;
    rig.drag((e.clientX - last.x) * 0.006, (e.clientY - last.y) * 0.003);
    last = { x: e.clientX, y: e.clientY };
  });
  window.addEventListener('pointerup', () => {
    if (last) rig.release();
    last = null;
  });
  el.addEventListener('wheel', (e) => rig.zoom(-e.deltaY * 0.001), { passive: true });
}
