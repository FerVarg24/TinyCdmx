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
