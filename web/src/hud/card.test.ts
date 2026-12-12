import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBus } from '../core/events';
import { LANDMARKS } from '../data/landmarks';
import { mountCard } from './card';

function setup() {
  document.body.innerHTML = '';
  const bus = createBus();
  const unmount = mountCard(document.body, bus, LANDMARKS);
  const card = () => document.body.querySelector('.tcx-card') as HTMLElement;
  return { bus, unmount, card };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('mountCard', () => {
  it('shows_card_on_focus_with_title_and_years', () => {
    const { bus, card } = setup();
    expect(card().hidden).toBe(true);
    bus.emit({ type: 'focus', landmarkId: 'templo-mayor' });
    expect(card().hidden).toBe(false);
    expect(card().querySelector('.tcx-card__title')?.textContent).toBe('Templo Mayor');
    expect(card().querySelector('.tcx-card__years')?.textContent).toBe('1325–1521');
    expect(document.body.textContent).toContain('© OpenStreetMap contributors');
  });

  it('card_is_anchored_in_top_band', () => {
    const { bus, card } = setup();
    bus.emit({ type: 'focus', landmarkId: 'bellas-artes' });
    expect(card().classList.contains('tcx-card--top')).toBe(true);
    expect(card().closest('[data-anchor="top"]')).not.toBeNull();
  });

  it('truncates_blurb_to_two_lines', () => {
    const { bus, card } = setup();
    const lm = { ...LANDMARKS[0], id: 'x', blurb: 'uno\ndos\ntres\ncuatro' };
    const b2 = createBus();
    document.body.innerHTML = '';
    mountCard(document.body, b2, [lm]);
    b2.emit({ type: 'focus', landmarkId: 'x' });
    const text = (document.body.querySelector('.tcx-card__text') as HTMLElement).textContent;
    expect(text).toContain('dos');
    expect(text).not.toContain('tres');
    void bus; void card;
  });

  it('hides_card_on_unfocus', () => {
    const { bus, card } = setup();
    bus.emit({ type: 'focus', landmarkId: 'templo-mayor' });
    bus.emit({ type: 'unfocus' });
    expect(card().classList.contains('tcx-card--out')).toBe(true);
    vi.advanceTimersByTime(400);
    expect(card().hidden).toBe(true);
    bus.emit({ type: 'focus', landmarkId: 'zocalo-catedral' });
    expect(card().classList.contains('tcx-card--out')).toBe(false);
    expect(card().hidden).toBe(false);
  });
});
