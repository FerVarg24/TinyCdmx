import { createFrameMeter } from './meter';
import type { FrameStats } from './meter';

declare global {
  interface Window {
    __tcxStats?: { stats(): FrameStats; reset(): void };
  }
}

/** Medidor de tiempo de cuadro: solo existe con `?stats=1` en la URL. */
export function mountStats(search: string = window.location.search): void {
  if (new URLSearchParams(search).get('stats') !== '1') return;
  let meter = createFrameMeter(240);
  const el = document.createElement('div');
  el.id = 'tcx-stats';
  el.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99999;padding:4px 8px;font:12px/1.3 monospace;color:#fff;background:rgba(0,0,0,.6);pointer-events:none'; // design-lint: ok HUD de depuración solo con ?stats=1
  document.body.appendChild(el);
  window.__tcxStats = { stats: () => meter.stats(), reset: () => { meter = createFrameMeter(240); } };
  let last = performance.now();
  let shown = last;
  const tick = (now: number): void => {
    meter.push(now - last);
    last = now;
    if (now - shown > 500) {
      shown = now;
      const s = meter.stats();
      el.textContent = `${s.mean.toFixed(1)} ms · p95 ${s.p95.toFixed(1)} · ${s.fps.toFixed(0)} FPS`;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
