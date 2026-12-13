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

## Dirección "Editorial de museo" (decisión humana, TCX-043)
Proyección sobre tul (pepper's ghost): el negro es transparente. **Nada de cajas con fondo ni bordes de tarjeta**; el texto flota con contraste propio. `--card-bg` es `#000000` y la ficha lo anula con `transparent`.
- Tipografía (2 familias OFL, servidas desde `web/public/fonts/`, sin Google Fonts en vivo): **EB Garamond** (serif de exhibición: nombre, año, respuesta) e **Inter** (versalitas pequeñas, datos, dock).
- Tokens por `data-theme` (`web/src/index.css`): `--card-title`, `--card-year`, `--card-text`, `--card-rule`, `--card-accent`.
- Movimiento: entradas ≤250 ms con opacidad + desplazamiento leve de 6 px; con `prefers-reduced-motion` no hay animación.

- Contraste sobre la escena: **sin degradados ni viñetas** (ni `linear-gradient` ni `radial-gradient` en el HUD). El contraste sale de color, peso y un `text-shadow` sutil.
- Indicador de gestos (`web/src/hud/indicator/`): texto compacto de 15 px («1 mano · Rotar · Activo»), sin píldora ni borde, `text-shadow` sutil.
- Pantalla completa: la tecla `P` (o `?full=1`) alterna el recuadro 1280×720 centrado (por defecto, calibración del proyector) y `#app` a 100vw×100vh; renderer, postfx y `camera.aspect` siguen la ventana. Se recuerda en `localStorage`. Ficha, dock, respuesta e indicador siguen anclados a `#app`.

## Ficha histórica (HUD)
- Franja superior (`top: 24px`, centrada, ancho máx. 1040 px), sin fondo ni borde.
- Fila 1: nombre del hito en serif de exhibición 48 px (izquierda) y **año como cifra grande** 48 px alineada a la derecha (cifras tabulares).
- Fila 2: **filete de 1 px** (`--card-rule`) a todo el ancho.
- Fila 3: época en **versalitas** con tracking (Inter 18 px).
- Fila 4: **1 línea de resumen** (Inter 24 px).
- Fila 5: **2 datos** (máx.) en una línea separados por un divisor vertical de 1 px.
- Legible a 3 m en 1280×720; contraste ≥ 7:1 sobre negro. Componente: `web/src/lib/ui/card.ts` + `web/src/hud/card.ts`.

## Respuesta de la IA (voz)
- Subtítulo de documental en el tercio inferior (`bottom: 150px`), **centrado, sin recuadro**, ancho de medida 880 px, máx. ~3 líneas, serif 32 px entre comillas tipográficas “…”.
- Arriba, pequeña y tenue, la pregunta transcrita: «— ¿quién la diseñó?» (Inter 18 px, 60 % de opacidad).
- Estados escuchando / buscando / pensando: **una línea discreta** («Escuchando…», «Pensando…», «Buscando…»; minúsculas, sin mayúsculas sostenidas) con tres puntos animados; al responder la línea desaparece. Errores en el mismo tono (sin color alarma ni caja).

## Dock de hitos
- Números y nombres en **versalitas pequeñas** (Inter 15 px, tracking). Sin píldoras ni borde. El activo se marca con un **filete de 1 px** debajo (`--card-year`) y texto a plena opacidad; el resto al 60 %.

## Pantallas (capturas 1280×720 en `web/public/design-lock/screens/`)
`atardecer-1280.png`, `neon-1280.png`: maqueta de referencia (bloques de color de la paleta) + ficha de ejemplo.

## Screens
| screen | recipe | hero |
|---|---|---|
| ficha (HUD) | franja superior, texto flotante con filete 1 px | nombre serif + año grande |
| respuesta | subtítulo centrado en el tercio inferior | respuesta entre comillas |
| dock | versalitas, activo con filete | nombres |
| maqueta | mapa 3D inclinado sobre negro | bloques de paleta |
