import { describe, expect, it } from 'vitest';
import { LANDMARKS } from '../data/landmarks';

describe('landmarks', () => {
  it('landmarks_has_eight_entries_with_coordinates_inside_cdmx', () => {
    expect(LANDMARKS).toHaveLength(8);
    const ids = new Set(LANDMARKS.map((l) => l.id));
    expect(ids.size).toBe(8);
    for (const l of LANDMARKS) {
      expect(l.lat).toBeGreaterThan(19.28);
      expect(l.lat).toBeLessThan(19.58);
      expect(l.lon).toBeGreaterThan(-99.37);
      expect(l.lon).toBeLessThan(-98.94);
      expect(l.years.length).toBeGreaterThan(0);
      expect(l.blurb.split('\n').length).toBeLessThanOrEqual(2);
    }
  });

  it('every_landmark_has_era_summary_and_2_to_3_facts', () => {
    for (const l of LANDMARKS) {
      expect(l.era?.length, l.id).toBeGreaterThan(0);
      expect(l.summary?.length, l.id).toBeGreaterThan(0);
      expect(l.summary).not.toContain('\n');
      expect(l.facts?.length, l.id).toBeGreaterThanOrEqual(2);
      expect(l.facts?.length, l.id).toBeLessThanOrEqual(3);
      for (const f of l.facts ?? []) expect(f).not.toContain('\n');
    }
  });
});
