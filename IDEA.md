# IDEA · Tiny CDMX

> Challenge: instalación interactiva proyectada · Event: Inauguración de la Utopía, CDMX, 12–13 dic 2026 (deadline 2026-12-13 08:00 America/Mexico_City). Tags: **[Decided]** · **[Recommended]** · **[To validate]**.
> Every pitch number comes from §10 with a source. §4 → vertical tasks · §6 → contract · §7 → spikes · §8 → acceptance.

## 0. Name and brand (fixed at T0)
- Name: Tiny CDMX · repo/domain: `github.com/FerVarg24/TinyCdmx` (sin dominio: corre local) · tagline: **Maqueta 3D de la CDMX controlada en el aire.** (8 palabras) **[Decided]**
- Renaming after T−50% needs a human `uak decision`.
- Look:
  1. https://tinyktm.bimsina.dev — diorama low-poly denso de OSM, iluminación de atardecer, sombras suaves, tilt-shift (look principal: Modo Atardecer Maqueta).
  2. https://miniworld.marceloeduardo.com/mini-world.html?from=r_mexico_city — isla 3D miniatura recortada que flota.
  3. https://googlemapsmania.blogspot.com/2026/02/explore-your-neighborhood-in-tron.html — modo noche neón sobre negro puro (Modo Noche Neón).
  - Fondo `#000000` fijo alrededor de la isla (para que en el proyector la ciudad flote en la pared). Paleta de la maqueta: crema, terracota, piedra, gris suave. **[Decided]**
  - Design lock ligero: solo estética 3D + HUD minimalista flotante (ficha histórica en la franja superior). Sin variantes de landing web. **[Decided]**

## 1. One line
For **visitantes y prensa en la inauguración de la Utopía**, who **esperan algo visualmente memorable en segundos**, **Tiny CDMX** lets them **explorar 8 hitos históricos sobre una maqueta 3D viva del Centro y Reforma controlada con gestos de manos en el aire**, unlike **una presentación o pantalla estática**.
Edge over other teams: Tiny Kathmandu y Mini World son webs que se manejan con mouse; Tiny CDMX es una instalación física proyectada, offline, controlada sin tocar nada, con navegación por imán a los hitos y una ficha diseñada para la pared real del lugar (franja oscura a la mitad).

## 2. Users
| Persona | Moment | Need | Flow step |
|---|---|---|---|
| Visitante de la inauguración | Pasa frente a la proyección con 1–2 min de atención | Entender sin instrucciones que puede controlarla con la mano | 1–3 |
| Prensa / fotógrafo | Busca una toma llamativa | Un momento visual fuerte (vuelo de cámara, cambio a neón) | 3, 5 |
| Operador (FerV) | En vivo, con luz del cuarto cambiante y posible falla de cámara | Ajustar brillo/modo/espejo con teclas y tener Plan B con teclado | 5 + teclas |

## 3. Demo case
El corredor real Centro Histórico → Alameda/Bellas Artes → Monumento a la Revolución → Reforma → Ángel → Chapultepec, construido con datos reales de OpenStreetMap, con 8 hitos en sus coordenadas reales y su fecha histórica conocida: Templo Mayor (1325–1521), Zócalo y Catedral (1573–1813), Palacio de Bellas Artes (1904–1934), Torre Latinoamericana (1956), Monumento a la Revolución (1910–1938), Ángel de la Independencia (1910), Castillo de Chapultepec (1785–1864) y La Utopía (2026). Es el recorrido que cualquier visitante de la CDMX reconoce, así que el "¡es mi ciudad!" llega solo.

## 4. Demo flow (6 steps or fewer, 3 min or less; each step = one vertical task)
Flujo de 5 pasos, ≤ 2 min. No hay API de red: la columna API es el módulo/evento local.

| # | User does | Sees on screen | API | Prio |
|---|---|---|---|---|
| 1 | Nada (reposo) | La isla 3D de la CDMX gira lentamente flotando en negro puro con tráfico encendido; tour automático si no hay manos > 10 s | `scene/idle` (render + tour) | P0 |
| 2 | Mete la mano frente al sensor | **Wow:** la ciudad responde al instante y se ilumina el anillo del monumento más cercano | `input:hand-detected` (MediaPipe → evento) | P0 |
| 3 | Desliza la mano izq./der. | La cámara vuela suave y se engancha al siguiente hito (Bellas Artes → Ángel → Chapultepec) | `input:swipe` → `nav:snap(next/prev)` | P0 |
| 4 | Mantiene la mano abierta 1 s | Zoom al monumento y aparece la ficha histórica (titular, año, ≤ 2 líneas) en la franja superior | `input:hold-open` → `nav:focus` + `hud:card` | P0 |
| 5 | El operador presiona `M` | Cambio en vivo de Atardecer Maqueta a Noche Neón sobre la misma ciudad | `key:M` → `theme:toggle` | P1 |

- Wow in one sentence: la maqueta responde a la mano del visitante y se enciende el anillo del hito más cercano · seconds until the wow: ≤ 20 (meta < 15). Plan B for steps that need network, mic or camera: cámara → teclado (`←/→` = swipe, `Enter` = mantener abierta, `Espacio` = toggle modo demo) y, si falla todo, el video `demo/plan-b.mp4`. Red: no se usa nunca.

## 5. Technical core
- Method: render 3D en tiempo real con three.js. Edificios de OSM fusionados en un solo `BufferGeometry` con color por vértice y altura de `height` / `building:levels` × 3.2 m (fallback por tipo de edificio). Árboles con `InstancedMesh`. Tráfico como partículas animadas a lo largo de las polilíneas de Reforma y Juárez. Postproceso: `ACESFilmicToneMapping`, sol bajo con `PCFSoftShadowMap`, N8AO/SSAO, bloom sutil y shader de tilt-shift. Gestos: MediaPipe Hands (`@mediapipe/tasks-vision`, WASM local) → máquina de estados de gestos (presencia, swipe con histéresis, mano abierta sostenida 1 s) → eventos de navegación. Navegación por imán: la cámara siempre interpola hacia uno de 8 puntos fijos; nunca hay cursor libre.
- No hay LLM en el producto. Todo es determinista y offline.
- Honest validation: ≥ 55 fps a 1280×720 en la RTX 4050 con todos los efectos; detección de gestos probada con 3 personas distintas y luz variable; el flujo completo corre sin red (modo avión).

## 6. Data (contract in `src/data/` y `public/data/`)
| Entity | Key fields | Source (license) |
|---|---|---|
| Building | `polygon[lon,lat]`, `height` \| `levels`, `kind` | OpenStreetMap vía Overpass, extraído una vez a `public/data/cdmx-osm.json` (ODbL) |
| Park / Tree | `polygon` (parque), puntos de árbol generados dentro del parque | OpenStreetMap (ODbL) + generación procedural |
| Road | `polyline`, `highway`, `name` (Reforma, Juárez para tráfico) | OpenStreetMap (ODbL) |
| Landmark | `id`, `name`, `years`, `lat`, `lon`, `blurb` (≤ 2 líneas), `glb?` | Coordenadas OSM/Wikipedia; texto propio |
| Hand model | `hand_landmarker.task` + WASM | Google MediaPipe (Apache-2.0), en `public/models/` |
| Landmark model (opcional) | `public/models/landmarks/<id>.glb` | Solo con licencia que permita uso; fallback procedural en código |

## 7. AI and external APIs (each = a 30-min spike + a recorded fallback)
| Use | Model/API [To validate] | Key owner | Fallback |
|---|---|---|---|
| Detección de manos | MediaPipe Hand Landmarker (`@mediapipe/tasks-vision`, WASM + GPU delegate, local) | Sin key | Teclado `←/→/Enter/Espacio` + modo demo automático |
| Datos del mapa | Overpass API (solo en build, una vez) | Sin key | JSON ya descargado y commiteado en `public/data/` |
| Kinect (futuro) | WebSocket local que emite los mismos eventos de gesto | Sin key | MediaPipe por webcam |

## 8. Rubric → evidence
| Official criterion | Weight | Step/artifact that proves it |
|---|---|---|
| C1 Calidad visual nivel maqueta | 35 | Pasos 1 y 5; capturas en Atardecer y Neón a 1280×720 |
| C2 Gestos robustos con snap | 25 | Pasos 2–4 |
| C3 Fiabilidad en vivo (offline, teclado, modo demo) | 20 | Flujo completo en modo avión; teclas de respaldo; tour tras 10 s |
| C4 Legibilidad en proyector | 15 | Paso 4: ficha en franja superior, legible a 3 m, sin scroll |
| C5 Contenido histórico correcto | 5 | 8 fichas con años de §3 |

## 9. Scope
Out: landing page de marketing, pitch, slides, cuentas de usuario, backend o servicios en la nube, cursor libre tipo mouse, menús visibles en pantalla · Simulated with `demo_data`: tráfico (partículas, no datos reales), árboles (generados dentro de los parques de OSM), La Utopía (modelo procedural) · UI language: español · Ethics/data: la webcam se procesa solo en memoria local, sin grabar ni enviar video; atribución de OSM visible.

Teclas de operación en vivo: `M` atardecer ↔ neón · `F` espejo horizontal (`scaleX(-1)`, para tul) · `+`/`-` brillo y bloom · `←`/`→` hito anterior/siguiente · `Enter` abrir ficha · `Espacio` modo demo automático.

## 10. Citable facts (verified on <date>)
| Fact | Source URL |
|---|---|
| Años de los 8 hitos (§3) [To validate] | <Wikipedia / INAH por hito> |
| Datos de mapa © OpenStreetMap contributors (ODbL) | https://www.openstreetmap.org/copyright |
