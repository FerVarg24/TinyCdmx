import { describe, expect, it } from 'vitest';
import { PerspectiveCamera } from 'three';
import { LANDMARKS } from '../data/landmarks';
import { createBus } from './events';
import { createRig } from '../nav/rig';
import { mountDock } from '../hud/dock';
import { mountCard } from '../hud/card';
import { buildProcedural } from '../scene/landmarks/procedural';

describe('landmarks', () => {
  it('landmarks_has_eleven_entries_with_coordinates_inside_cdmx', () => {
    expect(LANDMARKS).toHaveLength(11);
    const ids = new Set(LANDMARKS.map((l) => l.id));
    expect(ids.size).toBe(11);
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

  it('has_eleven_landmarks_with_unique_ids', () => {
    expect(LANDMARKS).toHaveLength(11);
    expect(new Set(LANDMARKS.map((l) => l.id)).size).toBe(11);
    for (const id of ['castillo-chapultepec', 'museo-antropologia', 'parque-mexico', 'tres-culturas']) {
      expect(LANDMARKS.map((l) => l.id)).toContain(id);
    }
  });

  it('new_landmarks_have_card_with_era_and_facts', () => {
    for (const id of ['museo-antropologia', 'parque-mexico', 'tres-culturas', 'hemiciclo-juarez']) {
      const l = LANDMARKS.find((x) => x.id === id);
      expect(l, id).toBeDefined();
      expect(l!.era?.length, id).toBeGreaterThan(0);
      expect(l!.summary?.length, id).toBeGreaterThan(0);
      expect(l!.facts?.length, id).toBeGreaterThanOrEqual(2);
      expect(l!.facts?.length, id).toBeLessThanOrEqual(3);
    }
  });

  it('la_utopia_is_removed', () => {
    expect(LANDMARKS.map((l) => l.id)).not.toContain('la-utopia');
    const g = buildProcedural('la-utopia');
    expect(g.getObjectByName('cupula')).toBeUndefined();
    expect(g.getObjectByName('orbe')).toBeUndefined();
  });

  it('every_landmark_has_model_card_and_position', () => {
    for (const l of LANDMARKS) {
      const g = buildProcedural(l.id);
      expect(g.children.length, l.id).toBeGreaterThan(0);
      const generic = g.children.length === 1 && g.children[0].name === 'cuerpo';
      expect(generic, `${l.id} cae al modelo genérico`).toBe(false);
      expect(l.name.length, l.id).toBeGreaterThan(0);
      expect(l.facts?.length, l.id).toBeGreaterThanOrEqual(2);
    }
  });

  it('dock_item_focuses_same_landmark_id', () => {
    LANDMARKS.forEach((lm, i) => {
      document.body.innerHTML = '';
      const bus = createBus();
      const rig = createRig({ camera: new PerspectiveCamera(), bus, landmarks: LANDMARKS, idleTourSeconds: 10 });
      mountCard(document.body, bus, LANDMARKS);
      mountDock(document.body, bus, LANDMARKS);
      const focused: string[] = [];
      bus.on('focus', (e) => focused.push(e.landmarkId));
      const pills = [...document.querySelectorAll<HTMLElement>('.tcx-dock__pill')];
      expect(pills[i].title).toBe(lm.name);
      pills[i].click();
      expect(rig.index, lm.id).toBe(i);
      bus.emit({ type: 'hold-open' });
      expect(focused, lm.id).toEqual([lm.id]);
      expect(document.querySelector('.tcx-card__title')?.textContent, lm.id).toBe(lm.name);
      const active = pills.findIndex((p) => p.classList.contains('tcx-dock__pill--active'));
      expect(active, lm.id).toBe(i);
    });
  });

  it('dock_follows_focus_when_rig_moves_on_its_own', () => {
    document.body.innerHTML = '';
    const bus = createBus();
    mountDock(document.body, bus, LANDMARKS);
    bus.emit({ type: 'focus', landmarkId: LANDMARKS[5].id });
    const pills = [...document.querySelectorAll('.tcx-dock__pill')];
    expect(pills.findIndex((p) => p.classList.contains('tcx-dock__pill--active'))).toBe(5);
  });
});
