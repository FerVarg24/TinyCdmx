// design-lint: ok — este archivo es la fuente de los tokens de color.
// Paletas de Tiny CDMX. Fuente de verdad: web/DESIGN.md.
// Las tareas de escena leen estas constantes; no hardcodear colores en otro lado.

import type { BuildingKind } from '../contracts';

export const WALL_TONES = {
  house:      ['#ffe4ba', '#f6ceae', '#f5e4cf', '#fcd7b4', '#ead0ac', '#f0d9ca'],
  apartments: ['#efe4cf', '#f9debb', '#eed3bd', '#e9d9c2', '#f0dbc3', '#f8eada'],
  commercial: ['#e5ded4', '#f1dac2', '#ddd4c8', '#f3e5d6', '#e3dbd6', '#f7e1cb'],
  civic:      ['#ffdaa9', '#f3c4a3', '#ffe2c0', '#efcfac', '#f5e0be', '#f6d1ae'],
  religious:  ['#ffe5b8', '#fad399', '#ffe6ca', '#f2cda5', '#fbd8a6', '#f9e7cc'],
  industrial: ['#e3d9c9', '#dfdad4', '#d7d4cb', '#e3d7cd', '#e8d2b8', '#dcd3c3'],
  other:      ['#e8dcc4', '#f2decc', '#e9d2b2', '#ecdacb', '#f4e1c0', '#eedec4'],
} satisfies Record<BuildingKind, string[]>;
export const ROOF_TONES = ['#c4623f', '#ce984b', '#99958c', '#879279'];

export const LANDMARK_TONES = {
  stone: '#dfd3be', volcanic: '#7a463b', concrete: '#c8c0b4', glass: '#5f788a',
  copper: '#5e857a', bronze: '#b89352', marble: '#eee8db', metal: '#b6b9ba',
  ochre: '#c48b3b', gold: '#c9a24b', forest: '#687454',
};

export interface Palette {
  /** Fondo alrededor de la isla: siempre negro puro para que flote en la pared. */
  background: string
  /** Colores de edificios por tipo (color por vértice). */
  building: { base: string; civic: string; tall: string; roof: string }
  ground: string
  park: string
  road: string
  water: string
  tree: string
  /** Luz principal (sol bajo en Atardecer; luz tenue en Neón). */
  sun: string
  ambient: string
  /** Partículas de tráfico. */
  traffic: string
  /** Anillo del hito más cercano / seleccionado. */
  ring: string
  /** Bloom: intensidad sugerida (0–2). */
  bloom: number
  /** Ficha histórica (HUD). */
  card: { bg: string; title: string; year: string; text: string; accent: string }
}

export const ATARDECER: Palette = {
  background: '#000000', // design-lint: ok
  building: { base: '#e8dcc4', civic: '#d9a98a', tall: '#b9b3a6', roof: '#c4623f' }, // design-lint: ok
  ground: '#b9ad95', // design-lint: ok
  park: '#7d9a55', // design-lint: ok
  road: '#8c867a', // design-lint: ok
  water: '#7f9aa3', // design-lint: ok
  tree: '#6f8a55', // design-lint: ok
  sun: '#ffb877', // design-lint: ok
  ambient: '#ffe9d2', // design-lint: ok
  traffic: '#ffd29a', // design-lint: ok
  ring: '#ff8a4c', // design-lint: ok
  bloom: 0.35,
  card: { bg: '#14100c', title: '#fff4e3', year: '#ffb877', text: '#ece1d0', accent: '#c4623f' }, // design-lint: ok
}

export const NEON: Palette = {
  background: '#000000', // design-lint: ok
  building: { base: '#0a1a2a', civic: '#12304a', tall: '#0d2238', roof: '#00e5ff' }, // design-lint: ok
  ground: '#03070d', // design-lint: ok
  park: '#0a3a2c', // design-lint: ok
  road: '#00b8d4', // design-lint: ok
  water: '#021622', // design-lint: ok
  tree: '#00ff9d', // design-lint: ok
  sun: '#4aa8ff', // design-lint: ok
  ambient: '#0a2a4a', // design-lint: ok
  traffic: '#ff2bd6', // design-lint: ok
  ring: '#00f0ff', // design-lint: ok
  bloom: 1.1,
  card: { bg: '#05080f', title: '#e8fbff', year: '#00f0ff', text: '#c9e8f0', accent: '#ff2bd6' }, // design-lint: ok
}

/** Holograma: monocromo cian/azul eléctrico con acentos blancos; el negro es transparente sobre el tul. */
export const HOLO: Palette = {
  background: '#000000', // design-lint: ok
  building: { base: '#062a3a', civic: '#0a4a5c', tall: '#083446', roof: '#8ff6ff' }, // design-lint: ok
  ground: '#00080d', // design-lint: ok
  park: '#0b4a50', // design-lint: ok
  road: '#2ee6ff', // design-lint: ok
  water: '#052a38', // design-lint: ok
  tree: '#3de0e8', // design-lint: ok
  sun: '#4aa8ff', // design-lint: ok
  ambient: '#0a3a5a', // design-lint: ok
  traffic: '#d8fcff', // design-lint: ok
  ring: '#ffffff', // design-lint: ok
  bloom: 0.8,
  card: { bg: '#02080c', title: '#eaffff', year: '#4df3ff', text: '#9fdcec', accent: '#4df3ff' }, // design-lint: ok
}

export type ThemeName = 'atardecer' | 'neon' | 'holo'

export const PALETTES: Record<ThemeName, Palette> = { atardecer: ATARDECER, neon: NEON, holo: HOLO }

/** Orden de la tecla M: Atardecer → Neón → Holograma → Atardecer. */
export const THEME_CYCLE: readonly ThemeName[] = ['atardecer', 'neon', 'holo']
/** La app abre en Holograma. */
export const DEFAULT_THEME: ThemeName = 'holo'
