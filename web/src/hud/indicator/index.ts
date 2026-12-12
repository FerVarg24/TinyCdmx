import type { EventBus, GestureMode } from '../../contracts';
import './indicator.css';

const ACTION: Record<GestureMode, string> = {
  idle: 'En espera',
  'grab-rotate': 'Rotar',
  'two-hand-zoom': 'Zoom',
  swipe: 'Cambiar hito',
  'auto-tour': 'Tour',
};

/** Indicador de gesto en la esquina inferior izquierda: manos detectadas y acción activa. */
export function mountIndicator(root: HTMLElement, bus: EventBus): () => void {
  const el = document.createElement('div');
  el.className = 'tcx-indicator';
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');
  const hands = document.createElement('span');
  hands.className = 'tcx-indicator__hands';
  const action = document.createElement('span');
  action.className = 'tcx-indicator__action';
  el.append(hands, action);
  root.append(el);

  const render = (mode: GestureMode, n: 0 | 1 | 2): void => {
    el.dataset.mode = mode;
    el.dataset.hands = String(n);
    hands.textContent = `${n} ${n === 1 ? 'mano' : 'manos'}`;
    action.textContent = ACTION[mode];
  };
  render('idle', 0);
  const off = bus.on('gesture-state', (e) => render(e.mode, e.hands));
  return () => {
    off?.();
    el.remove();
  };
}
