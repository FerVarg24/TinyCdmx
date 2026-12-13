import type { AppContext, AppEvent } from '../contracts';

const BRIGHTNESS_STEP = 0.1;

let current: ((e: KeyboardEvent) => void) | null = null;

function mapKey(key: string): AppEvent | null {
  switch (key) {
    case 'ArrowLeft':
      return { type: 'swipe', direction: 'left' };
    case 'ArrowRight':
      return { type: 'swipe', direction: 'right' };
    case 'Enter':
      return { type: 'hold-open' };
    case ' ':
      return { type: 'demo-toggle' };
    case 'm':
    case 'M':
      return { type: 'theme-toggle' };
    case 'f':
    case 'F':
      return { type: 'mirror-toggle' };
    case '+':
    case '=':
      return { type: 'brightness', delta: BRIGHTNESS_STEP };
    case '-':
    case '_':
      return { type: 'brightness', delta: -BRIGHTNESS_STEP };
    default:
      if (/^[1-8]$/.test(key)) return { type: 'select-landmark', index: Number(key) - 1 };
      return null;
  }
}

export function init(ctx: AppContext): void {
  if (current) window.removeEventListener('keydown', current);
  current = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'p' || e.key === 'P') {
      // Recuadro 1280×720 ↔ pantalla completa: evento DOM local, sin tocar el contrato del bus.
      e.preventDefault();
      window.dispatchEvent(new Event('tcx:layout-toggle'));
      return;
    }
    const event = mapKey(e.key);
    if (!event) return;
    e.preventDefault();
    if (event.type === 'mirror-toggle') {
      const root = document.documentElement;
      root.style.transform = root.style.transform === 'scaleX(-1)' ? '' : 'scaleX(-1)';
    }
    ctx.bus.emit(event);
  };
  window.addEventListener('keydown', current);
}
