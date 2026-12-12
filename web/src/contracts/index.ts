import type { PerspectiveCamera, Scene, WebGLRenderer } from 'three';

/** Hito histórico (IDEA.md §6). `lat`/`lon` en grados WGS84. */
export interface Landmark {
  id: string;
  name: string;
  years: string;
  lat: number;
  lon: number;
  /** Texto de la ficha, ≤ 2 líneas. */
  blurb: string;
  glb?: string;
  /** Época corta para la ficha (p. ej. "Mexica · 1325–1521"). */
  era?: string;
  /** Resumen de 1 línea. */
  summary?: string;
  /** 2–3 datos curiosos de 1 línea cada uno. */
  facts?: string[];
}

/** Estado del gesto activo, para el HUD. */
export type GestureMode = 'idle' | 'grab-rotate' | 'two-hand-zoom' | 'swipe' | 'auto-tour';

export type BuildingKind = 'house' | 'apartments' | 'commercial' | 'civic' | 'religious' | 'industrial' | 'other';

/** Coordenadas locales en metros, origen en el Zócalo (x este, y norte). */
export type Point2 = [number, number];

export interface Building {
  polygon: Point2[];
  /** Altura en metros, si OSM la trae. */
  height?: number;
  levels?: number;
  kind: BuildingKind;
}

export interface Park {
  polygon: Point2[];
  name?: string;
}

export interface Road {
  polyline: Point2[];
  highway: string;
  name?: string;
}

export interface OsmData {
  buildings: Building[];
  parks: Park[];
  water?: Park[];
  roads: Road[];
}

export type AppEvent =
  | { type: 'hand-detected' }
  | { type: 'hand-lost' }
  | { type: 'swipe'; direction: 'left' | 'right' }
  | { type: 'hold-open' }
  | { type: 'focus'; landmarkId: string }
  | { type: 'unfocus' }
  | { type: 'theme-toggle' }
  | { type: 'mirror-toggle' }
  | { type: 'brightness'; delta: number }
  | { type: 'demo-toggle' }
  /** Saltar directo a un hito por índice (dock, teclas 1–8). */
  | { type: 'select-landmark'; index: number }
  /** Estado del gesto activo y número de manos detectadas. */
  | { type: 'gesture-state'; mode: GestureMode; hands: 0 | 1 | 2 };

export type AppEventType = AppEvent['type'];

export type Handler<T extends AppEventType> = (event: Extract<AppEvent, { type: T }>) => void;

export interface EventBus {
  on<T extends AppEventType>(type: T, handler: Handler<T>): () => void;
  emit(event: AppEvent): void;
}

export interface AppConfig {
  width: number;
  height: number;
  /** Segundos sin manos antes del tour automático. */
  idleTourSeconds: number;
}

export interface AppContext {
  scene: Scene;
  camera: PerspectiveCamera;
  renderer: WebGLRenderer;
  bus: EventBus;
  data: OsmData;
  landmarks: Landmark[];
  config: AppConfig;
}

export interface FeatureModule {
  init(ctx: AppContext): void;
}
