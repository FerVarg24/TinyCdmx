import { PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import type { AppConfig, AppContext, FeatureModule, OsmData } from './contracts';
import { createBus } from './core/events';
import { LANDMARKS } from './data/landmarks';
import osmMini from './fixtures/osm-mini.json';
import * as renderer from './scene/renderer';
import * as city from './scene/city';
import * as vegetation from './scene/vegetation';
import * as traffic from './scene/traffic';
import * as postfx from './scene/postfx';
import * as theme from './scene/theme';
import * as landmarks from './scene/landmarks/index';
import * as nav from './nav/index';
import * as hands from './input/hands';
import * as keyboard from './input/keyboard';
import * as hud from './hud/index';
import * as voice from './voice/voice';
import { installLayout } from './layout';

export interface BootDeps {
  makeRenderer?: () => WebGLRenderer;
}

const CONFIG: AppConfig = { width: 1280, height: 720, idleTourSeconds: 10 };

// Orden de init: renderer primero, hud al final.
const MODULES: FeatureModule[] = [
  renderer, city, vegetation, traffic, postfx, theme, landmarks, nav, hands, keyboard, hud,
];

export function boot(root: HTMLElement, deps: BootDeps = {}): AppContext {
  const gl = (deps.makeRenderer ?? (() => new WebGLRenderer({ antialias: true })))();
  gl.setPixelRatio(1);
  gl.setSize(CONFIG.width, CONFIG.height);
  gl.setClearColor(0x000000, 1);
  root.appendChild(gl.domElement);

  const ctx: AppContext = {
    scene: new Scene(),
    camera: new PerspectiveCamera(45, CONFIG.width / CONFIG.height, 1, 20000),
    renderer: gl,
    bus: createBus(),
    data: osmMini as unknown as OsmData,
    landmarks: LANDMARKS,
    config: CONFIG,
  };
  for (const m of MODULES) m.init(ctx);
  installLayout(ctx, root);
  voice.init(ctx);
  return ctx;
}

const app = typeof document !== 'undefined' ? document.getElementById('app') : null;
if (app) boot(app);
