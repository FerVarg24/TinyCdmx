import type { EventBus, Landmark } from '../contracts';
import { createCard } from '../lib/ui/card';
import './hud.css';
import './card.css';

const FADE_MS = 240;

export function mountCard(root: HTMLElement, bus: EventBus, landmarks: Landmark[] = []): () => void {
  const band = document.createElement('div');
  band.className = 'tcx-hud-top';
  band.dataset.anchor = 'top';
  root.appendChild(band);

  const card = createCard(band);
  card.el.classList.add('tcx-card--top');

  const textEl = card.el.querySelector('.tcx-card__text') as HTMLElement;
  const rule = document.createElement('hr');
  rule.className = 'tcx-card__rule';
  rule.setAttribute('aria-hidden', 'true');
  const era = document.createElement('p');
  era.className = 'tcx-card__era';
  const summary = document.createElement('p');
  summary.className = 'tcx-card__summary';
  const facts = document.createElement('ul');
  facts.className = 'tcx-card__facts';
  card.el.insertBefore(rule, textEl);
  card.el.insertBefore(era, textEl);
  textEl.after(summary, facts);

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
    const bullets = (lm.facts ?? []).slice(0, 3);
    const rich = bullets.length > 0 && !!lm.summary;
    card.show({ title: lm.name, years: lm.years, lines: lm.blurb.split('\n').slice(0, 2) });
    textEl.hidden = rich;
    summary.textContent = rich ? (lm.summary as string) : '';
    summary.hidden = !rich;
    era.textContent = rich ? (lm.era ?? '') : '';
    era.hidden = !era.textContent;
    facts.replaceChildren(...(rich ? bullets : []).map((f) => Object.assign(document.createElement('li'), { textContent: f })));
    facts.hidden = !rich;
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
