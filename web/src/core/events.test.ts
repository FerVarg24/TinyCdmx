import { describe, expect, it, vi } from 'vitest';
import { createBus } from './events';

describe('event bus', () => {
  it('bus_delivers_typed_events_to_subscribers', () => {
    const bus = createBus();
    const onSwipe = vi.fn();
    const onTheme = vi.fn();
    const off = bus.on('swipe', onSwipe);
    bus.on('theme-toggle', onTheme);

    bus.emit({ type: 'swipe', direction: 'right' });
    expect(onSwipe).toHaveBeenCalledTimes(1);
    expect(onSwipe).toHaveBeenCalledWith({ type: 'swipe', direction: 'right' });
    expect(onTheme).not.toHaveBeenCalled();

    off();
    bus.emit({ type: 'swipe', direction: 'left' });
    expect(onSwipe).toHaveBeenCalledTimes(1);
  });
});
