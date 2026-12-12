import { describe, expect, it } from 'vitest';

const fsId: string = 'node:fs';
const { readFileSync } = (await import(/* @vite-ignore */ fsId)) as { readFileSync: (p: URL, enc: string) => string };
const read = (f: string) => readFileSync(new URL(f === './index.ts' ? './index.ts' : '../index.css', import.meta.url), 'utf8');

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
