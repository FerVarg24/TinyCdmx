import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SRGBColorSpace, BoxGeometry, DirectionalLight, Group, HemisphereLight, Mesh, MeshStandardMaterial, PerspectiveCamera, Scene } from 'three';
import type { AppContext, AppEvent } from '../contracts';
import { createBus } from '../core/events';

const setPreset = vi.fn();
vi.mock('./postfx', () => ({ getPostfx: () => ({ setPreset }) }));

import { applyTheme, init } from './theme';
import { PALETTES } from '../theme/palette';

function makeCtx(): AppContext {
  const scene = new Scene();
  const island = new Group();
  island.name = 'island';
  const buildings = new Mesh(new BoxGeometry(), new MeshStandardMaterial({ vertexColors: true }));
  buildings.name = 'buildings';
  const ground = new Mesh(new BoxGeometry(), new MeshStandardMaterial({ color: '#cfc6b4' }));
  ground.name = 'ground';
  island.add(buildings, ground);
  scene.add(island, new DirectionalLight('#ffb877', 3.2), new HemisphereLight('#ffe9d2', '#cfc6b4', 0.9));
  const data = { buildings: [], parks: [], roads: [{ highway: 'primary', polyline: [[0, 0], [100, 0]] }, { highway: 'footway', polyline: [[0, 5], [50, 5]] }] };
  return { scene, camera: new PerspectiveCamera(), bus: createBus(), data } as unknown as AppContext;
}

const mat = (ctx: AppContext) => (ctx.scene.getObjectByName('buildings') as Mesh).material as MeshStandardMaterial;
const lum = (m: MeshStandardMaterial) => m.color.r + m.color.g + m.color.b;

describe('tema', () => {
  beforeEach(() => setPreset.mockClear());

  it('toggles_between_sunset_and_neon', () => {
    const ctx = makeCtx();
    init(ctx);
    const sun = ctx.scene.children.find((o) => o instanceof DirectionalLight) as DirectionalLight;
    const sunsetColor = sun.color.getHexString();
    ctx.bus.emit({ type: 'theme-toggle' } as AppEvent);
    expect(sun.color.getHexString()).not.toBe(sunsetColor);
    ctx.bus.emit({ type: 'theme-toggle' } as AppEvent);
    expect(sun.color.getHexString()).toBe(sunsetColor);
  });

  it('neon_darkens_buildings_and_enables_window_emissive', () => {
    const ctx = makeCtx();
    applyTheme('atardecer', ctx);
    const dayLum = lum(mat(ctx));
    expect(mat(ctx).emissiveIntensity).toBe(0);
    applyTheme('neon', ctx);
    expect(lum(mat(ctx))).toBeLessThan(dayLum);
    expect(mat(ctx).emissiveIntensity).toBeGreaterThan(0);
  });

  it('applies_matching_postfx_preset', () => {
    const ctx = makeCtx();
    applyTheme('neon', ctx);
    expect(setPreset).toHaveBeenLastCalledWith('neon');
    applyTheme('atardecer', ctx);
    expect(setPreset).toHaveBeenLastCalledWith('atardecer');
  });

  it('neon_lights_up_avenues_and_hides_them_in_sunset', () => {
    const ctx = makeCtx();
    applyTheme('neon', ctx);
    const av = ctx.scene.getObjectByName('avenues') as Mesh;
    expect(av.visible).toBe(true);
    expect(av.geometry.getAttribute('position').count).toBe(4); // solo la vía principal, no el footway
    applyTheme('atardecer', ctx);
    expect(av.visible).toBe(false);
  });

  it('water_color_is_muted_blue_grey', () => {
    const ctx = makeCtx();
    const water = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
    water.name = 'water';
    ctx.scene.add(water);
    applyTheme('atardecer', ctx);
    const c = (water.material as MeshStandardMaterial).color;
    const hsl = { h: 0, s: 0, l: 0 };
    c.getHSL(hsl, SRGBColorSpace);
    const hex = c.getHex(SRGBColorSpace);
    const [r, , b] = [hex >> 16, hex >> 8 & 255, hex & 255];
    expect(r / b).toBeGreaterThanOrEqual(0.82); // recoge la luz cálida del atardecer
    expect(c.b).toBeGreaterThan(c.r);
    expect(hsl.h).toBeGreaterThan(0.45);
    expect(hsl.h).toBeLessThan(0.62);
    expect(hsl.s).toBeLessThan(0.3);
    expect(hsl.l).toBeGreaterThan(0.45);
    applyTheme('neon', ctx);
    const n = (water.material as MeshStandardMaterial).color;
    expect(n.b).toBeGreaterThan(n.r);
    expect(n.r + n.g + n.b).toBeLessThan(0.5);
  });

  it('m_cycles_atardecer_neon_holo', () => {
    const ctx = makeCtx();
    init(ctx);
    const seen: string[] = [];
    for (let i = 0; i < 6; i++) {
      ctx.bus.emit({ type: 'theme-toggle' } as AppEvent);
      seen.push(document.documentElement.dataset.theme ?? '');
    }
    expect(seen).toEqual(['atardecer', 'neon', 'holo', 'atardecer', 'neon', 'holo']);
    expect(setPreset).toHaveBeenLastCalledWith('holo');
  });

  it('app_starts_in_holo', () => {
    const ctx = makeCtx();
    init(ctx);
    expect(document.documentElement.dataset.theme).toBe('holo');
    expect(setPreset).toHaveBeenLastCalledWith('holo');
    const sun = ctx.scene.children.find((o) => o instanceof DirectionalLight) as DirectionalLight;
    expect(sun.color.getHexString()).toBe(PALETTES.holo.sun.slice(1));
  });

  it('holo_keeps_pure_black_background', () => {
    expect(PALETTES.holo.background).toBe('#000000');
    const ctx = makeCtx();
    applyTheme('holo', ctx);
    expect(ctx.scene.background ?? null).toBeNull();
    expect(ctx.scene.fog ?? null).toBeNull();
    const ground = ctx.scene.getObjectByName('ground') as Mesh;
    const c = (ground.material as MeshStandardMaterial).color;
    expect(c.r + c.g + c.b).toBeLessThan(0.05); // el suelo no ilumina el tul
  });
});
