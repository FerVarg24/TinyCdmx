/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';

import indexTs from './index.ts?raw';
import indexCss from '../index.css?raw';

const read = (f: string) => (f === './index.ts' ? indexTs : indexCss);

describe('estilos de la ficha', () => {
  it('hud_imports_design_tokens_and_hud_styles', () => {
    const src = read('./index.ts');
    expect(src).toMatch(/import\s+['"]\.\.\/index\.css['"]/);
    expect(src).toMatch(/import\s+['"]\.\/hud\.css['"]/);
  });

  it('card_title_font_is_at_least_44px', () => {
    const m = /\.tcx-card__title\s*\{[^}]*font-size:\s*(\d+)px/.exec(read('../index.css'));
    expect(Number(m?.[1])).toBeGreaterThanOrEqual(44);
  });

  it('card_has_solid_dark_background', () => {
    const css = read('../index.css');
    expect(/\.tcx-card\s*\{[^}]*background:\s*var\(--card-bg\)/.test(css)).toBe(true);
    expect(/--card-bg:\s*#[0-9a-f]{6}\b/i.test(css)).toBe(true);
  });
});
