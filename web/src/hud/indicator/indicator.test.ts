import { describe, expect, it } from 'vitest';
import { createBus } from '../../core/events';
import { mountIndicator } from './index';

const setup = () => {
  const root = document.createElement('div');
  const bus = createBus();
  const off = mountIndicator(root, bus);
  const el = () => root.querySelector('.tcx-indicator') as HTMLElement;
  return { root, bus, off, el };
};

describe('indicador de gesto', () => {
  it('indicator_shows_hand_count_and_action_from_gesture_state', () => {
    const { bus, el } = setup();
    expect(el()).not.toBeNull();
    bus.emit({ type: 'gesture-state', mode: 'grab-rotate', hands: 1 });
    expect(el().textContent).toContain('1 mano');
    expect(el().textContent).toContain('Rotar');
    bus.emit({ type: 'gesture-state', mode: 'two-hand-zoom', hands: 2 });
    expect(el().textContent).toContain('2 manos');
    expect(el().textContent).toContain('Zoom');
    bus.emit({ type: 'gesture-state', mode: 'swipe', hands: 1 });
    expect(el().textContent).toContain('Cambiar hito');
    bus.emit({ type: 'gesture-state', mode: 'idle', hands: 0 });
    expect(el().textContent).toContain('0 manos');
    expect(el().dataset.hands).toBe('0');
  });

  it('indicator_shows_tour_when_mode_is_auto_tour', () => {
    const { bus, el, off, root } = setup();
    bus.emit({ type: 'gesture-state', mode: 'auto-tour', hands: 0 });
    expect(el().textContent).toContain('Tour');
    expect(el().dataset.mode).toBe('auto-tour');
    off();
    expect(root.querySelector('.tcx-indicator')).toBeNull();
  });
});

describe('indicador de activación', () => {
  it('indicator_shows_engage_state_inactive_arming_active', () => {
    const { el, off } = setup();
    const send = (state: string) => window.dispatchEvent(new CustomEvent('tcx:engage', { detail: { state } }));
    send('arming');
    expect(el().dataset.engage).toBe('arming');
    expect(el().textContent).toContain('Armando');
    send('active');
    expect(el().textContent).toContain('Activo');
    send('inactive');
    expect(el().dataset.engage).toBe('inactive');
    const node = el();
    off();
    send('active');
    expect(node.dataset.engage).toBe('inactive');
  });
});
