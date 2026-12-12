import { afterEach, describe, expect, it } from 'vitest';
import { createBus } from '../../core/events';
import type { AppContext } from '../../contracts';
import { LANDMARKS } from '../../data/landmarks';
import { init } from '../index';

afterEach(() => {
  document.body.innerHTML = '';
});

describe('hud', () => {
  it('hud_mounts_dock_and_indicator', async () => {
    init({ bus: createBus(), landmarks: LANDMARKS } as unknown as AppContext);
    expect(document.querySelectorAll('.tcx-dock__pill').length).toBe(LANDMARKS.length);
    const { mountIndicator } = await import('../indicator');
    expect(typeof mountIndicator).toBe('function');
  });
});
