import { PerspectiveCamera } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AppContext } from './contracts';
import { FRAME_SIZE, installLayout, resolveMode, targetSize } from './layout';

const fsId: string = 'node:fs';
const { readFileSync } = (await import(/* @vite-ignore */ fsId)) as { readFileSync: (p: URL | string, enc: string) => string };
const read = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8');

function setup() {
  const root = document.createElement('div');
  const camera = new PerspectiveCamera(45, 16 / 9, 1, 100);
  const renderer = { setSize: vi.fn() };
  const ctx = { camera, renderer } as unknown as AppContext;
  const layout = installLayout(ctx, root);
  return { root, camera, renderer, layout };
}

afterEach(() => {
  window.localStorage.clear();
  window.history.replaceState(null, '', '/');
});

describe('layout', () => {
  it('full_mode_resizes_renderer_and_camera_aspect', () => {
    expect(targetSize('frame', { width: 1920, height: 1080 })).toEqual(FRAME_SIZE);
    expect(targetSize('full', { width: 1920, height: 1000 })).toEqual({ width: 1920, height: 1000 });
    const { camera, renderer, layout, root } = setup();
    Object.assign(window, { innerWidth: 1000, innerHeight: 500 });
    expect(layout.toggle()).toBe('full');
    expect(renderer.setSize).toHaveBeenLastCalledWith(1000, 500);
    expect(camera.aspect).toBeCloseTo(2);
    expect(root.classList.contains('tcx-full')).toBe(true);
    Object.assign(window, { innerWidth: 800, innerHeight: 800 });
    window.dispatchEvent(new Event('resize'));
    expect(renderer.setSize).toHaveBeenLastCalledWith(800, 800);
    expect(camera.aspect).toBeCloseTo(1);
    expect(layout.toggle()).toBe('frame');
    expect(renderer.setSize).toHaveBeenLastCalledWith(1280, 720);
    expect(camera.aspect).toBeCloseTo(16 / 9);
    expect(root.classList.contains('tcx-full')).toBe(false);
    layout.dispose();
  });

  it('full_mode_persists_and_url_param', () => {
    expect(resolveMode('', null)).toBe('frame');
    expect(resolveMode('', 'full')).toBe('full');
    expect(resolveMode('?full=1', null)).toBe('full');
    expect(resolveMode('?full=1', 'frame')).toBe('full');
    expect(resolveMode('?full=0', 'full')).toBe('frame');
    const { layout } = setup();
    layout.toggle();
    expect(window.localStorage.getItem('tcx:layout')).toBe('full');
    layout.dispose();
    const again = setup();
    expect(again.root.classList.contains('tcx-full')).toBe(true);
    again.layout.dispose();
  });

  it('p_key_toggles_full_viewport', () => {
    const { root, layout } = setup();
    window.dispatchEvent(new Event('tcx:layout-toggle'));
    expect(root.classList.contains('tcx-full')).toBe(true);
    window.dispatchEvent(new Event('tcx:layout-toggle'));
    expect(root.classList.contains('tcx-full')).toBe(false);
    layout.dispose();
    expect(read('./index.css')).toMatch(/#app\.tcx-full\s*\{[^}]*100vw[^}]*100vh/);
  });
});
