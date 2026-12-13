import { afterEach, describe, expect, it } from 'vitest';
import { createBus } from '../core/events';
import type { AppContext, AppEvent } from '../contracts';
import { init } from './keyboard';

function setup() {
  const bus = createBus();
  const events: AppEvent[] = [];
  for (const type of ['swipe', 'hold-open', 'theme-toggle', 'mirror-toggle', 'brightness', 'demo-toggle', 'select-landmark'] as const) {
    bus.on(type, (e) => events.push(e));
  }
  init({ bus } as unknown as AppContext);
  return events;
}

function press(key: string) {
  window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
}

afterEach(() => {
  document.documentElement.style.transform = '';
});

describe('keyboard', () => {
  it('arrow_right_emits_swipe_next', () => {
    const events = setup();
    press('ArrowRight');
    press('ArrowLeft');
    expect(events).toEqual([
      { type: 'swipe', direction: 'right' },
      { type: 'swipe', direction: 'left' },
    ]);
  });

  it('enter_emits_hold_open', () => {
    const events = setup();
    press('Enter');
    press(' ');
    expect(events).toEqual([{ type: 'hold-open' }, { type: 'demo-toggle' }]);
  });

  it('f_toggles_mirror_on_root', () => {
    const events = setup();
    press('f');
    expect(document.documentElement.style.transform).toBe('scaleX(-1)');
    expect(events).toEqual([{ type: 'mirror-toggle' }]);
    press('F');
    expect(document.documentElement.style.transform).toBe('');
  });

  it('m_emits_theme_toggle', () => {
    const events = setup();
    press('m');
    expect(events).toEqual([{ type: 'theme-toggle' }]);
  });

  it('plus_and_minus_emit_brightness_steps', () => {
    const events = setup();
    press('+');
    press('-');
    expect(events).toEqual([
      { type: 'brightness', delta: 0.1 },
      { type: 'brightness', delta: -0.1 },
    ]);
  });

  it('digit_keys_emit_select_landmark_with_index', () => {
    const events = setup();
    press('1');
    press('8');
    press('9');
    press('0');
    expect(events).toEqual([
      { type: 'select-landmark', index: 0 },
      { type: 'select-landmark', index: 7 },
    ]);
  });
});

describe('keyboard layout (TCX-044)', () => {
  it('p_key_dispatches_layout_toggle_window_event', () => {
    setup();
    let n = 0;
    const on = () => { n += 1; };
    window.addEventListener('tcx:layout-toggle', on);
    press('p');
    press('P');
    window.removeEventListener('tcx:layout-toggle', on);
    expect(n).toBe(2);
  });
});
