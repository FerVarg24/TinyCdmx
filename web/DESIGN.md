# DESIGN · Tiny CDMX (provisional, a confirmar por el humano)

Dirección elegida por el agente de noche (ver `uak decision`): **Atardecer Maqueta** apegado a la ref. 1 (Tiny Kathmandu) y **Noche Neón** apegado a la ref. 3 (Tron). Si el humano la cambia, solo se editan `web/src/theme/palette.ts` y este archivo; las tareas de escena leen la paleta y se ajustan solas.

## Reglas fijas
- Fondo `#000000` siempre alrededor de la isla (la ciudad flota en la pared). Sin gradientes de fondo.
- 1280×720 sin scroll. Sin menús visibles ni cursor.
- Idioma de la UI: español. Atribución "© OpenStreetMap contributors" discreta, esquina inferior derecha, 12 px, 60 % de opacidad.

## Paletas (fuente: `web/src/theme/palette.ts`)
| Token | Atardecer Maqueta | Noche Neón |
|---|---|---|
| background | `#000000` | `#000000` |
| edificio base / cívico / alto | `#e8dcc4` / `#d9a98a` / `#b9b3a6` | `#0a1a2a` / `#12304a` / `#0d2238` |
| techo / arista | `#c4623f` terracota | `#00e5ff` cian |
| suelo / parque / agua | `#cfc6b4` / `#8a9a6b` / `#7f9aa3` | `#03070d` / `#0a3a2c` / `#021622` |
| calles / tráfico | `#9b968c` / `#ffd29a` | `#00b8d4` / `#ff2bd6` |
| luz principal | `#ffb877` sol bajo, sombras suaves | `#4aa8ff` tenue |
| anillo de hito | `#ff8a4c` | `#00f0ff` |
| bloom | 0.35 | 1.1 |

Look de escena (tarea de render): Atardecer = sombras suaves PCF, AO, tilt-shift, tono ACES cálido. Neón = edificios oscuros con aristas emisivas y bloom sobre negro.

## Ficha histórica (HUD)
- Anclada en la **franja superior**: `top: 24px`, centrada horizontalmente, ancho máx. 1040 px. Nunca al centro (la pared tiene una franja oscura a media altura).
- Fondo **sólido** oscuro (sin transparencia), sin franja lateral de color: el acento va en el año (`--card-year`).
- Tipografía (legible a 3 m en 1280×720): titular 44 px bold, año 28 px semibold (cifras tabulares), texto 26 px, máx. **2 líneas** (recorte con line-clamp). Fuente Inter / Segoe UI / system-ui; contraste ≥ 7:1.
- Aparece con `hud:card` (fade 300 ms; sin animación con `prefers-reduced-motion`). Componente: `web/src/lib/ui/card.ts` + `web/src/index.css`.

## Pantallas (capturas 1280×720 en `web/public/design-lock/screens/`)
`atardecer-1280.png`, `neon-1280.png`: maqueta de referencia (bloques de color de la paleta) + ficha de ejemplo.

## Screens
| screen | recipe | hero |
|---|---|---|
| ficha (HUD) | franja superior, fondo sólido | titular + año |
| maqueta | mapa 3D inclinado sobre negro | bloques de paleta |
