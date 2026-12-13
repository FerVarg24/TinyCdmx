/// <reference types="vite/client" />
import { beforeEach, describe, expect, it, vi } from 'vitest';
const fsId: string = 'node:fs';
const { readFileSync } = (await import(/* @vite-ignore */ fsId)) as { readFileSync: (p: string, enc: string) => string };
const css = readFileSync(decodeURI(new globalThis.URL('../index.css', import.meta.url).pathname), 'utf8');

const paths = [
  '../scene/renderer',
  '../scene/city',
  '../scene/vegetation',
  '../scene/traffic',
  '../scene/postfx',
  '../scene/theme',
  '../scene/landmarks/index',
  '../nav/index',
  '../input/hands',
  '../input/keyboard',
  '../hud/index',
] as const;

const calls: string[] = [];

vi.mock('../scene/renderer', () => ({ init: vi.fn(() => calls.push('../scene/renderer')) }));
vi.mock('../scene/city', () => ({ init: vi.fn(() => calls.push('../scene/city')) }));
vi.mock('../scene/vegetation', () => ({ init: vi.fn(() => calls.push('../scene/vegetation')) }));
vi.mock('../scene/traffic', () => ({ init: vi.fn(() => calls.push('../scene/traffic')) }));
vi.mock('../scene/postfx', () => ({ init: vi.fn(() => calls.push('../scene/postfx')) }));
vi.mock('../scene/theme', () => ({ init: vi.fn(() => calls.push('../scene/theme')) }));
vi.mock('../scene/landmarks/index', () => ({ init: vi.fn(() => calls.push('../scene/landmarks/index')) }));
vi.mock('../nav/index', () => ({ init: vi.fn(() => calls.push('../nav/index')) }));
vi.mock('../input/hands', () => ({ init: vi.fn(() => calls.push('../input/hands')) }));
vi.mock('../input/keyboard', () => ({ init: vi.fn(() => calls.push('../input/keyboard')) }));
vi.mock('../hud/index', () => ({ init: vi.fn(() => calls.push('../hud/index')) }));

describe('main', () => {
  beforeEach(() => {
    calls.length = 0;
  });

  it('main_initializes_every_feature_module_once', async () => {
    const { boot } = await import('../main');
    const root = document.createElement('div');
    const fakeRenderer = {
      domElement: document.createElement('canvas'),
      setSize: vi.fn(),
      setPixelRatio: vi.fn(),
      setClearColor: vi.fn(),
    } as never;
    boot(root, { makeRenderer: () => fakeRenderer });

    expect([...calls].sort()).toEqual([...paths].sort());
    expect(calls).toHaveLength(paths.length);
    // renderer primero, hud al final
    expect(calls[0]).toBe('../scene/renderer');
    expect(root.querySelector('canvas')).not.toBeNull();
  });

  it('canvas_is_centered_in_viewport', () => {
    const app = /#app\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(app).toMatch(/display:\s*grid/);
    expect(app).toMatch(/place-items:\s*center/);
    expect(app).toMatch(/background:\s*#000000/);
    expect(app).toMatch(/overflow:\s*hidden/);
    // HUD (ficha, dock, indicador) anclado al canvas 1280×720, no a la ventana
    expect(app).toMatch(/width:\s*1280px/);
    expect(app).toMatch(/height:\s*720px/);
    expect(app).toMatch(/transform:\s*translate\(-50%,\s*-50%\)/);
  });
});
