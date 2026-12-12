// design-lint: ok — este archivo es la fuente de los tokens de color.
// Paletas de Tiny CDMX. Fuente de verdad: web/DESIGN.md.
// Las tareas de escena leen estas constantes; no hardcodear colores en otro lado.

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
  background: '#000000',
  building: { base: '#e8dcc4', civic: '#d9a98a', tall: '#b9b3a6', roof: '#c4623f' },
  ground: '#cfc6b4',
  park: '#8a9a6b',
  road: '#9b968c',
  water: '#7f9aa3',
  tree: '#6f8a55',
  sun: '#ffb877',
  ambient: '#ffe9d2',
  traffic: '#ffd29a',
  ring: '#ff8a4c',
  bloom: 0.35,
  card: { bg: '#14100c', title: '#fff4e3', year: '#ffb877', text: '#ece1d0', accent: '#c4623f' },
}

export const NEON: Palette = {
  background: '#000000',
  building: { base: '#0a1a2a', civic: '#12304a', tall: '#0d2238', roof: '#00e5ff' },
  ground: '#03070d',
  park: '#0a3a2c',
  road: '#00b8d4',
  water: '#021622',
  tree: '#00ff9d',
  sun: '#4aa8ff',
  ambient: '#0a2a4a',
  traffic: '#ff2bd6',
  ring: '#00f0ff',
  bloom: 1.1,
  card: { bg: '#05080f', title: '#e8fbff', year: '#00f0ff', text: '#c9e8f0', accent: '#ff2bd6' },
}

export type ThemeName = 'atardecer' | 'neon'

export const PALETTES: Record<ThemeName, Palette> = { atardecer: ATARDECER, neon: NEON }
