import type { EventBus, GestureMode } from '../../contracts';
import './indicator.css';

const ACTION: Record<GestureMode, string> = {
  idle: 'En espera',
  'grab-rotate': 'Rotar',
  'two-hand-zoom': 'Zoom',
  swipe: 'Cambiar hito',
  'auto-tour': 'Tour',
};

const ENGAGE = {
  inactive: 'Inactivo · abre la palma',
  arming: 'Armando…',
  active: 'Activo',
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
  const engage = document.createElement('span');
  engage.className = 'tcx-indicator__engage';
  el.append(hands, action, engage);
  root.append(el);

  const render = (mode: GestureMode, n: 0 | 1 | 2): void => {
    el.dataset.mode = mode;
    el.dataset.hands = String(n);
    hands.textContent = `${n} ${n === 1 ? 'mano' : 'manos'}`;
    action.textContent = ACTION[mode];
  };
  render('idle', 0);
  const off = bus.on('gesture-state', (e) => render(e.mode, e.hands));
  // Activación de gestos (inactivo → armando → activo): la emite la máquina de gestos como evento de ventana.
  const onEngage = (ev: Event): void => {
    const state = (ev as CustomEvent<{ state: keyof typeof ENGAGE }>).detail.state;
    el.dataset.engage = state;
    engage.textContent = ENGAGE[state];
  };
  window.addEventListener('tcx:engage', onEngage);
  return () => {
    off?.();
    window.removeEventListener('tcx:engage', onEngage);
    el.remove();
  };
}
