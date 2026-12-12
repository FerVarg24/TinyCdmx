import '../index.css';
import './hud.css';
import type { AppContext } from '../contracts';
import { mountCard } from './card';

export function init(ctx: AppContext): void {
  mountCard(document.body, ctx.bus, ctx.landmarks);
  // la ficha toma sus colores de :root[data-theme]; scene/theme no toca el DOM
  let neon = false;
  ctx.bus.on('theme-toggle', () => {
    neon = !neon;
    document.documentElement.dataset.theme = neon ? 'neon' : 'atardecer';
  });
}
