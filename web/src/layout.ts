import type { AppContext } from './contracts';

export type LayoutMode = 'frame' | 'full';

export const FRAME_SIZE = { width: 1280, height: 720 } as const;
const STORAGE_KEY = 'tcx:layout';
export const TOGGLE_EVENT = 'tcx:layout-toggle';

/** Tamaño objetivo del canvas: recuadro fijo 1280×720 o toda la ventana. */
export function targetSize(mode: LayoutMode, win: { width: number; height: number }): { width: number; height: number } {
  return mode === 'full' ? { width: win.width, height: win.height } : { ...FRAME_SIZE };
}

/** `?full=1|0` manda sobre lo guardado; por defecto, el recuadro. */
export function resolveMode(search: string, stored: string | null): LayoutMode {
  const param = new URLSearchParams(search).get('full');
  if (param === '1') return 'full';
  if (param === '0') return 'frame';
  return stored === 'full' ? 'full' : 'frame';
}

function readStored(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStored(mode: LayoutMode): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    /* almacenamiento no disponible: el modo solo dura la sesión */
  }
}

/** Aplica el modo a #app, renderer y cámara; sigue el resize de la ventana (el composer lo sigue desde postfx). */
export function installLayout(ctx: AppContext, root: HTMLElement): { toggle(): LayoutMode; dispose(): void } {
  let mode = resolveMode(window.location.search, readStored());
  const apply = (): void => {
    const { width, height } = targetSize(mode, { width: window.innerWidth, height: window.innerHeight });
    root.classList.toggle('tcx-full', mode === 'full');
    ctx.renderer.setSize(width, height);
    ctx.camera.aspect = width / height;
    ctx.camera.updateProjectionMatrix();
    window.dispatchEvent(new Event('tcx:layout-changed'));
  };
  const toggle = (): LayoutMode => {
    mode = mode === 'full' ? 'frame' : 'full';
    writeStored(mode);
    apply();
    return mode;
  };
  const onResize = (): void => {
    if (mode === 'full') apply();
  };
  const onToggle = (): void => {
    toggle();
  };
  window.addEventListener('resize', onResize);
  window.addEventListener(TOGGLE_EVENT, onToggle);
  apply();
  return {
    toggle,
    dispose(): void {
      window.removeEventListener('resize', onResize);
      window.removeEventListener(TOGGLE_EVENT, onToggle);
    },
  };
}
