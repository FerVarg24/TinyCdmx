import { describe, expect, it } from 'vitest';

const fsId: string = 'node:fs';
const { readFileSync } = (await import(/* @vite-ignore */ fsId)) as { readFileSync: (p: URL | string, enc: string) => string };
const here = (import.meta as unknown as { dirname: string }).dirname;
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

const existsId: string = 'node:fs';
const fs = (await import(/* @vite-ignore */ existsId)) as { existsSync: (p: string) => boolean };
const css = () => read('../index.css');

describe('estilos editoriales', () => {
  it('themes_have_card_tokens', () => {
    const src = css();
    const blocks = [/:root\s*\{([^}]*)\}/, /:root\[data-theme='neon'\]\s*\{([^}]*)\}/, /:root\[data-theme='holo'\]\s*\{([^}]*)\}/];
    for (const re of blocks) {
      const body = re.exec(src)?.[1] ?? '';
      for (const t of ['--card-title', '--card-year', '--card-text', '--card-rule']) expect(body, `${re} ${t}`).toContain(`${t}:`);
    }
    expect(/:root\s*\{[^}]*--bg:\s*#000000/.test(src)).toBe(true);
    expect(/--card-bg:\s*#000000/.test(src)).toBe(true);
  });

  it('fonts_are_self_hosted', () => {
    const src = css();
    expect(src).not.toMatch(/googleapis|gstatic|https?:\/\//);
    const faces = [...src.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((m) => m[1]);
    expect(faces.length).toBeGreaterThanOrEqual(2);
    const families = new Set(faces.map((f) => /font-family:\s*'([^']+)'/.exec(f)?.[1]));
    expect(families.size).toBeLessThanOrEqual(2);
    for (const f of faces) {
      const url = /url\('\/fonts\/([^']+\.woff2)'\)/.exec(f)?.[1];
      expect(url, f).toBeTruthy();
      expect(fs.existsSync(`${here}/../../public/fonts/${url}`), String(url)).toBe(true);
    }
    for (const lic of ['OFL-eb-garamond.txt', 'OFL-inter.txt']) expect(fs.existsSync(`${here}/../../public/fonts/${lic}`), lic).toBe(true);
  });

  it('card_has_hairline_rule_and_two_visible_facts', () => {
    const hud = readFileSync(`${here}/card.css`, 'utf8');
    expect(hud).toMatch(/\.tcx-card__rule\s*\{[^}]*1px/);
    expect(hud).toMatch(/small-caps/);
    expect(hud).toMatch(/nth-child\(n\s*\+\s*3\)/);
    expect(/\.tcx-card--top\s*\{[^}]*background:\s*transparent/.test(hud)).toBe(true);
  });
});

describe('sin degradados en el HUD (TCX-044)', () => {
  it('no_bottom_or_top_gradient_in_hud', () => {
    for (const f of ['../index.css', './card.css', './hud.css', './indicator/indicator.css', '../voice/voice.css', './dock/dock.css']) {
      const src = readFileSync(`${here}/${f}`, 'utf8');
      expect(src, f).not.toMatch(/(linear|radial)-gradient/);
    }
    expect(read('../index.css')).not.toMatch(/#app::before/);
  });

  it('indicator_badge_is_compact', () => {
    const src = readFileSync(`${here}/indicator/indicator.css`, 'utf8');
    const block = /\.tcx-indicator\s*\{([^}]*)\}/.exec(src)?.[1] ?? '';
    expect(Number(/font-size:\s*(\d+)px/.exec(block)?.[1])).toBeLessThanOrEqual(16);
    expect(block).not.toMatch(/border-radius:\s*999px/);
    expect(block).not.toMatch(/border:\s*1px solid var\(--card-accent\)/);
    expect(Number(/padding:\s*(\d+)px/.exec(block)?.[1] ?? 0)).toBeLessThanOrEqual(4);
  });
});
