import type { EventBus, Landmark } from '../../contracts';
import './dock.css';

/** Nombre corto: primera palabra que no sea artículo. */
function shortName(name: string): string {
  const words = name.split(/\s+/);
  return (/^(la|el|los|las)$/i.test(words[0]) && words[1]) || words[0];
}

/** Barra inferior con una pill por hito; la del hito activo se ilumina. */
export function mountDock(root: HTMLElement, bus: EventBus, landmarks: Landmark[]): () => void {
  const nav = document.createElement('nav');
  nav.className = 'tcx-dock';
  nav.setAttribute('aria-label', 'Hitos');
  root.appendChild(nav);

  const pills = landmarks.map((lm, i) => {
    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'tcx-dock__pill';
    pill.innerHTML = '<span class="tcx-dock__key"></span><span class="tcx-dock__name"></span>';
    (pill.querySelector('.tcx-dock__key') as HTMLElement).textContent = String(i + 1);
    (pill.querySelector('.tcx-dock__name') as HTMLElement).textContent = shortName(lm.name);
    pill.title = lm.name;
    pill.addEventListener('click', () => bus.emit({ type: 'select-landmark', index: i }));
    nav.appendChild(pill);
    return pill;
  });

  let active = 0;
  const paint = () => {
    pills.forEach((p, i) => {
      p.classList.toggle('tcx-dock__pill--active', i === active);
      if (i === active) p.setAttribute('aria-current', 'true');
      else p.removeAttribute('aria-current');
    });
  };
  paint();

  const n = landmarks.length;
  const offSelect = bus.on('select-landmark', ({ index }) => {
    if (index < 0 || index >= n) return;
    active = index;
    paint();
  });
  // El rig también se mueve solo (gira, imán, tour): la pill sigue al hito enfocado por id.
  const offFocus = bus.on('focus', ({ landmarkId }) => {
    const i = landmarks.findIndex((l) => l.id === landmarkId);
    if (i < 0) return;
    active = i;
    paint();
  });
  const offSwipe = bus.on('swipe', ({ direction }) => {
    if (n === 0) return;
    active = (active + (direction === 'right' ? 1 : -1) + n) % n;
    paint();
  });

  return () => {
    offSelect();
    offFocus();
    offSwipe();
    nav.remove();
  };
}
