import type { EventBus, Landmark } from '../contracts';
import { createCard } from '../lib/ui/card';
import './hud.css';

const FADE_MS = 300;

export function mountCard(root: HTMLElement, bus: EventBus, landmarks: Landmark[] = []): () => void {
  const band = document.createElement('div');
  band.className = 'tcx-hud-top';
  band.dataset.anchor = 'top';
  root.appendChild(band);

  const card = createCard(band);
  card.el.classList.add('tcx-card--top');

  const attribution = document.createElement('small');
  attribution.className = 'tcx-attribution';
  attribution.textContent = '© OpenStreetMap contributors';
  root.appendChild(attribution);

  let timer: ReturnType<typeof setTimeout> | undefined;

  const offFocus = bus.on('focus', ({ landmarkId }) => {
    const lm = landmarks.find((l) => l.id === landmarkId);
    if (!lm) return;
    clearTimeout(timer);
    card.el.classList.remove('tcx-card--out');
    card.show({ title: lm.name, years: lm.years, lines: lm.blurb.split('\n').slice(0, 2) });
  });
  const offUnfocus = bus.on('unfocus', () => {
    if (card.el.hidden) return;
    card.el.classList.add('tcx-card--out');
    clearTimeout(timer);
    timer = setTimeout(() => card.hide(), FADE_MS);
  });

  return () => {
    offFocus();
    offUnfocus();
    clearTimeout(timer);
    band.remove();
    attribution.remove();
  };
}
