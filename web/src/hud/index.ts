import '../index.css';
import './hud.css';
import type { AppContext } from '../contracts';
import { mountCard } from './card';

export function init(ctx: AppContext): void {
  mountCard(document.body, ctx.bus, ctx.landmarks);
}
