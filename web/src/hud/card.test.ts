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

  it('card_shows_title_era_summary_and_bullets', () => {
    const { bus, card } = setup();
    bus.emit({ type: 'focus', landmarkId: 'torre-latino' });
    const lm = LANDMARKS.find((l) => l.id === 'torre-latino')!;
    expect(card().querySelector('.tcx-card__title')?.textContent).toBe(lm.name);
    expect(card().querySelector('.tcx-card__era')?.textContent).toBe(lm.era);
    expect(card().querySelector('.tcx-card__summary')?.textContent).toBe(lm.summary);
    const bullets = [...card().querySelectorAll('.tcx-card__facts li')].map((li) => li.textContent);
    expect(bullets).toEqual(lm.facts);
  });

  it('card_falls_back_to_blurb_without_facts', () => {
    const lm = { ...LANDMARKS[0], id: 'y', era: undefined, summary: undefined, facts: undefined, blurb: 'uno\ndos' };
    const b = createBus();
    document.body.innerHTML = '';
    mountCard(document.body, b, [lm]);
    b.emit({ type: 'focus', landmarkId: 'y' });
    expect((document.body.querySelector('.tcx-card__text') as HTMLElement).hidden).toBe(false);
    expect(document.body.querySelector('.tcx-card__text')?.textContent).toContain('dos');
    expect(document.body.querySelectorAll('.tcx-card__facts li')).toHaveLength(0);
  });

  it('card_stays_under_45_visible_words', () => {
    for (const lm of LANDMARKS) {
      const { bus, card } = setup();
      bus.emit({ type: 'focus', landmarkId: lm.id });
      const visible = [...card().querySelectorAll('.tcx-card > *:not([hidden])')].map((e) => e.textContent).join(' ');
      const words = visible.trim().split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w));
      expect(words.length, lm.id).toBeLessThanOrEqual(45);
    }
  });

  it('card_is_anchored_to_top_edge', () => {
    const { bus, card } = setup();
    bus.emit({ type: 'focus', landmarkId: 'templo-mayor' });
    expect(card().closest('[data-anchor="top"]')).not.toBeNull();
    // La posición (top: 24px, sin centrado vertical) vive en CSS; aquí solo que no haya estilos en línea que la muevan.
    expect(card().classList.contains('tcx-card--top')).toBe(true);
    expect(card().style.top).toBe('');
    expect(card().style.bottom).toBe('');
    expect(card().style.transform).toBe('');
  });

  it('card_renders_editorial_hierarchy', () => {
    const { bus, card } = setup();
    bus.emit({ type: 'focus', landmarkId: 'torre-latino' });
    const order = [...card().children].map((c) => c.className.replace('tcx-card__', ''));
    expect(order.indexOf('title')).toBeGreaterThanOrEqual(0);
    expect(order.indexOf('years')).toBeGreaterThan(order.indexOf('title'));
    expect(order.indexOf('rule')).toBeGreaterThan(order.indexOf('years'));
    expect(order.indexOf('era')).toBeGreaterThan(order.indexOf('rule'));
    expect(order.indexOf('summary')).toBeGreaterThan(order.indexOf('era'));
    expect(order.indexOf('facts')).toBeGreaterThan(order.indexOf('summary'));
    expect(card().querySelector('.tcx-card__rule')?.getAttribute('aria-hidden')).toBe('true');
    expect(card().querySelectorAll('.tcx-card__facts li').length).toBeGreaterThanOrEqual(2);
  });
});
