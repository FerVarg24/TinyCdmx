import { afterEach, describe, expect, it } from 'vitest';
import { createBus } from '../../core/events';
import type { AppEvent } from '../../contracts';
import { LANDMARKS } from '../../data/landmarks';
import { mountDock } from './index';

function setup() {
  const bus = createBus();
  const events: AppEvent[] = [];
  bus.on('select-landmark', (e) => events.push(e));
  const root = document.createElement('div');
  document.body.appendChild(root);
  mountDock(root, bus, LANDMARKS);
  return { bus, events, root };
}

const active = (root: HTMLElement) =>
  [...root.querySelectorAll('.tcx-dock__pill')].findIndex((p) => p.classList.contains('tcx-dock__pill--active'));

afterEach(() => {
  document.body.innerHTML = '';
});

describe('dock', () => {
  it('clicking_a_pill_emits_select_landmark', () => {
    const { events, root } = setup();
    const pills = root.querySelectorAll<HTMLElement>('.tcx-dock__pill');
    expect(pills.length).toBe(LANDMARKS.length);
    pills[3].click();
    expect(events).toEqual([{ type: 'select-landmark', index: 3 }]);
  });

  it('dock_highlights_active_landmark_after_swipe', () => {
    const { bus, root } = setup();
    expect(active(root)).toBe(0);
    bus.emit({ type: 'swipe', direction: 'right' });
    expect(active(root)).toBe(1);
    bus.emit({ type: 'swipe', direction: 'left' });
    bus.emit({ type: 'swipe', direction: 'left' });
    expect(active(root)).toBe(LANDMARKS.length - 1);
    bus.emit({ type: 'select-landmark', index: 4 });
    expect(active(root)).toBe(4);
  });
});

const fsId: string = 'node:fs';
const { readFileSync } = (await import(/* @vite-ignore */ fsId)) as { readFileSync: (p: URL | string, enc: string) => string };
const here = (import.meta as unknown as { dirname: string }).dirname;

describe('dock editorial', () => {
  it('dock_marks_active_with_rule', () => {
    const { root } = setup();
    const pills = [...root.querySelectorAll('.tcx-dock__pill')];
    expect(pills[0].classList.contains('tcx-dock__pill--active')).toBe(true);
    expect(pills[0].getAttribute('aria-current')).toBe('true');
    const css = readFileSync(`${here}/dock.css`, 'utf8');
    const active = /\.tcx-dock__pill--active\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(active).toMatch(/border-bottom|box-shadow|text-decoration/); // filete
    expect(active).not.toMatch(/background\s*:\s*var\(--card-year\)/);
    const dock = /\.tcx-dock\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(dock).not.toMatch(/border\s*:/);
    expect(dock).not.toMatch(/border-radius/);
    expect(/\.tcx-dock__pill\s*\{([^}]*)\}/.exec(css)?.[1] ?? '').not.toMatch(/border-radius/);
    expect(css).toMatch(/small-caps/);
  });
});
