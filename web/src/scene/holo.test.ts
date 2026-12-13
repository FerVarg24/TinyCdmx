import { describe, expect, it } from 'vitest';
import { BoxGeometry, Mesh, MeshStandardMaterial } from 'three';
import { flickerFactor, patchHoloMaterial } from './holo';

describe('holograma', () => {
  it('holo_building_material_has_fresnel_and_scanlines', () => {
    const mat = new MeshStandardMaterial();
    const prior: string[] = [];
    mat.onBeforeCompile = () => { prior.push('islandClip'); };
    patchHoloMaterial(mat, 'building');
    const shader = {
      uniforms: {} as Record<string, { value: unknown }>,
      vertexShader: '#include <common>\nvoid main() {\n#include <begin_vertex>\n}',
      fragmentShader: '#include <common>\nvoid main() {\n  gl_FragColor = vec4(1.0);\n#include <dithering_fragment>\n}',
    };
    mat.onBeforeCompile(shader as never, undefined as never);
    expect(prior).toEqual(['islandClip']); // encadena el parche anterior
    expect(shader.fragmentShader).toMatch(/fresnel/i);
    expect(shader.fragmentShader).toMatch(/scanline/i);
    expect(shader.fragmentShader).toContain('gl_FragCoord');
    expect(shader.uniforms.uHoloTime).toBeDefined();
    expect(shader.uniforms.uHoloMix).toBeDefined();
    expect(new Mesh(new BoxGeometry(), mat).material).toBe(mat);
  });

  it('reduced_motion_disables_flicker', () => {
    for (let t = 0; t < 60; t += 0.07) expect(flickerFactor(t, true)).toBe(1);
    let min = 1;
    for (let t = 0; t < 60; t += 0.013) {
      const f = flickerFactor(t, false);
      expect(f).toBeLessThanOrEqual(1);
      expect(f).toBeGreaterThanOrEqual(0.7); // sin marear
      min = Math.min(min, f);
    }
    expect(min).toBeLessThan(1); // ocasionalmente parpadea
  });
});
