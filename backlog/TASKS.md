# Backlog published on claims (uak plan)

Append-only; added to .uak/TASKS.md from main. Why: adding tasks never waits for a PR.
## TCX-015 · Ficha legible a 3 m y sin franja de tilt-shift

- **Type:** bug
- **Priority:** P0
- **Estimate:** 45 min
- **Rubric / Spec:** C4, C1 · `IDEA.md` §4 paso 4
- **Depends on:** None
- **Paths:** web/src/hud/, web/src/scene/tiltshift.ts, web/src/scene/postfx.test.ts
- **Reads:** web/src/index.css, web/src/lib/ui/card.ts, web/DESIGN.md, web/src/scene/postfx.ts
- **Freeze-Allowed:** no
- **Acceptance:** Recipe: detail · Hero: ficha histórica., Hoy `web/src/index.css` (los tokens del design lock) y `web/src/hud/hud.css` nunca se importan, así que la ficha sale en Times, negra y sin fondo. `web/src/hud/index.ts` los importa (sin cambiar el archivo de arranque, que es de TCX-001)., La ficha queda en la franja superior con fondo oscuro sólido, la tipografía de `web/DESIGN.md`, un titular ≥ 44 px y un texto ≥ 26 px a 1280×720, y se lee a 3 m., En la pantalla ya no se ve la franja horizontal entre y ≈ 230 y 490 px: el peso del tilt-shift es continuo (sin salto de brillo ni de color en el borde del foco) y la zona enfocada y la desenfocada tienen la misma exposición., Capturas a 1280 en `.uak-shots/TCX-015/` en Atardecer y en Neón, con veredicto SHIP del design-critic.
- **Tests:** hud_imports_design_tokens_and_hud_styles, card_title_font_is_at_least_44px, card_has_solid_dark_background, tiltshift_weight_is_continuous_at_focus_edge, tiltshift_does_not_change_brightness_in_focus
- **Verify:** `npm --prefix web test -- --run src/hud/ src/scene/postfx.test.ts && npm --prefix web run build`
- **Next step:** escribir `tiltshift_weight_is_continuous_at_focus_edge` en `web/src/scene/postfx.test.ts` y ver el salto en `web/src/scene/tiltshift.ts`.

## TCX-016 · Isla flotante: la cámara de reposo muestra la maqueta entera sobre negro puro

- **Type:** bug
- **Priority:** P0
- **Estimate:** 60 min
- **Rubric / Spec:** C1 · `IDEA.md` §4 paso 1, §0
- **Depends on:** None
- **Paths:** web/src/scene/renderer.ts, web/src/scene/city.ts, web/src/scene/city.test.ts, web/src/nav/
- **Reads:** web/src/contracts/, web/src/theme/palette.ts, web/src/data/landmarks.ts
- **Freeze-Allowed:** no
- **Acceptance:** En reposo y en el tour, la isla completa (Centro → Chapultepec) cabe en 1280×720 con al menos 8 % de margen negro `#000000` en cada lado: la ciudad flota en la pared, como en las referencias 1 y 2., La isla tiene un borde recortado limpio (losa con canto visible, en tono piedra) y nada se dibuja fuera de ella. `city.ts` exporta `ISLAND_RADIUS` (o la forma de la isla) para que árboles y tráfico se recorten igual., El snap a un hito y el zoom con mano abierta siguen funcionando: la cámara se acerca desde la vista de isla y vuelve a ella con `unfocus` o al empezar el tour., La isla gira lentamente en reposo sin salirse del cuadro.
- **Tests:** idle_camera_frames_whole_island_with_black_margin, tour_keeps_island_inside_frame, buildings_outside_island_are_clipped, island_has_visible_base_edge, unfocus_returns_camera_to_island_view
- **Verify:** `npm --prefix web test -- --run src/scene/city.test.ts src/nav/ && npm --prefix web run build`
- **Next step:** proyectar el bounding box de la isla con la cámara de reposo en `idle_camera_frames_whole_island_with_black_margin` (`web/src/nav/rig.test.ts`).

## TCX-017 · Hitos detallados y reconocibles desde la vista de isla

- **Type:** feature
- **Priority:** P0
- **Estimate:** 60 min
- **Rubric / Spec:** C1, C5 · `IDEA.md` §3
- **Depends on:** None
- **Paths:** web/src/scene/landmarks/
- **Reads:** web/src/data/landmarks.ts, web/src/theme/palette.ts, web/src/contracts/
- **Freeze-Allowed:** no
- **Acceptance:** Cada procedural se reconoce por su silueta, con material clay mate de la paleta (no rojo saturado): Templo Mayor (basamento escalonado con dos templos), Catedral (dos torres y cúpula), Bellas Artes (cúpula central y alas), Torre Latino (prisma esbelto con antena), Monumento a la Revolución (arco cuádruple con cúpula), Ángel (columna con victoria dorada), Castillo de Chapultepec (sobre su cerro), La Utopía (pieza distintiva)., La escala hace que cada hito destaque sobre los edificios vecinos desde la vista de isla, y el anillo de resalte se ve a 3 m., La carga de `.glb` con material clay y el fallback procedural siguen igual.
- **Tests:** each_procedural_has_recognizable_parts, landmark_materials_use_clay_palette, landmarks_stand_above_neighbor_buildings, highlight_ring_is_visible_from_island_view
- **Verify:** `npm --prefix web test -- --run src/scene/landmarks/`
- **Next step:** reescribir `buildProcedural(id)` en `web/src/scene/landmarks/procedural.ts`, un hito por función.

## TCX-018 · Árboles y tráfico densos y visibles, recortados a la isla

- **Type:** feature
- **Priority:** P1
- **Estimate:** 45 min
- **Rubric / Spec:** C1 · `IDEA.md` §4 paso 1
- **Depends on:** TCX-016
- **Paths:** web/src/scene/vegetation.ts, web/src/scene/vegetation.test.ts, web/src/scene/traffic.ts, web/src/scene/traffic.test.ts, web/src/scene/neon/
- **Reads:** web/src/scene/city.ts, web/src/theme/palette.ts, web/src/contracts/
- **Freeze-Allowed:** no
- **Acceptance:** Con los datos reales hay ≥ 2 000 árboles low-poly (copa + tronco, dos tonos de verde y variación de escala) en la Alameda, el camellón de Reforma y Chapultepec, en un solo `InstancedMesh`., El tráfico se ve desde la vista de isla: puntos de luz cálidos en Atardecer y cian/blanco en Neón, con densidad suficiente para que Reforma y Juárez se lean como avenidas vivas., Nada se dibuja fuera de la isla (usa la forma que exporta `city.ts`)., Sigue a ≥ 55 fps en la RTX 4050 (no medible aquí: dejar `MAX_TREES` y la densidad ajustables).
- **Tests:** scatters_at_least_2000_trees_with_real_parks, trees_have_varied_scale_and_two_tones, trees_and_traffic_are_clipped_to_island, traffic_particles_are_visible_from_island_view
- **Verify:** `npm --prefix web test -- --run src/scene/vegetation.test.ts src/scene/traffic.test.ts`
- **Next step:** leer la forma de la isla que exporta `web/src/scene/city.ts` y aplicarla en `scatterTrees`.
## TCX-019 · Pulido visual final: alturas comprimidas, zócalo oscuro y la cúpula verde de la Alameda

- **Type:** feature
- **Priority:** P0
- **Estimate:** 45 min
- **Rubric / Spec:** C1 · `IDEA.md` §0
- **Depends on:** None
- **Paths:** web/src/scene/city.ts, web/src/scene/city.test.ts, web/src/scene/theme.ts, web/src/scene/theme.test.ts, web/src/scene/landmarks/procedural.ts, web/src/scene/landmarks/procedural.test.ts
- **Reads:** web/src/data/landmarks.ts, web/src/scene/landmarks/index.ts, web/src/theme/palette.ts
- **Freeze-Allowed:** no
- **Acceptance:** Compresión suave de altura en `city.ts`: `h <= 40 ? h * 2.2 : 88 + (h - 40) * 0.65`. Las torres de Reforma ya no se ven como postes blancos más altos que la Torre Latino., Las ventanas procedurales de los edificios de más de 25 m tienen un poco más de contraste en los dos modos., El canto del disco (`island-edge`) mide unos 40 m y es oscuro, como zócalo de maqueta de museo: `#2b2622` en Atardecer y `#0c1420` en Neón (lo cambia `theme.ts`)., Se explica la cúpula verde que asoma entre los árboles de la Alameda (¿hito mal ubicado o duplicado?) y se corrige en `procedural.ts`. Si la causa es una coordenada de `data/landmarks.ts`, se manda a TCX-020 con `uak msg TCX-020 --kind request`., El fondo sigue en `#000000` en los dos modos.
- **Tests:** compresses_heights_above_40m, keeps_torre_latino_taller_than_reforma_towers, island_edge_is_thin_and_dark_in_both_themes, no_landmark_mesh_inside_alameda_trees
- **Verify:** `npm --prefix web test -- --run src/scene/city.test.ts src/scene/theme.test.ts src/scene/landmarks/procedural.test.ts && npm --prefix web run build`
- **Next step:** escribir `compresses_heights_above_40m` en `web/src/scene/city.test.ts` contra `buildingHeight`.

## TCX-020 · Contenido histórico atractivo y ficha superior escaneable en 5 segundos

- **Type:** feature
- **Priority:** P0
- **Estimate:** 60 min
- **Rubric / Spec:** C5, C4 · `IDEA.md` §3, §4 paso 4
- **Depends on:** None
- **Paths:** web/src/data/landmarks.ts, web/src/core/landmarks.test.ts, web/src/hud/card.ts, web/src/hud/card.test.ts, web/src/hud/hud.css
- **Reads:** web/src/contracts/index.ts, web/src/lib/ui/card.ts, web/src/index.css, web/DESIGN.md
- **Freeze-Allowed:** no
- **Acceptance:** Recipe: detail · Hero: ficha histórica., Cada uno de los 8 hitos trae `era`, `summary` (1 línea clara) y `facts` (2–3 datos curiosos de 1 línea: récords, anécdotas, no texto de enciclopedia). Ejemplos: el hundimiento de Bellas Artes, la resistencia sísmica de la Torre Latino en 1957 y 1985, la fundación de Tenochtitlan en el Templo Mayor. Todo verificable: la fuente de cada dato va en un comentario en `data/landmarks.ts`., La ficha muestra título, época, resumen y 2–3 bullets. Tiene como máximo ~45 palabras visibles, tipografía grande legible a 3 m, y va pegada al borde superior (nunca baja al centro) a 1280×720., Se sigue mostrando `blurb` si un hito no tiene `facts`., Capturas a 1280 en `.uak-shots/TCX-020/` (Atardecer y Neón), con veredicto SHIP del design-critic.
- **Tests:** every_landmark_has_era_summary_and_2_to_3_facts, card_shows_title_era_summary_and_bullets, card_stays_under_45_visible_words, card_is_anchored_to_top_edge
- **Verify:** `npm --prefix web test -- --run src/core/landmarks.test.ts src/hud/card.test.ts && npm --prefix web run build`
- **Next step:** escribir `every_landmark_has_era_summary_and_2_to_3_facts` en `web/src/core/landmarks.test.ts`.

## TCX-021 · Dock holográfico de hitos: pills 1–8 abajo, con click y teclas

- **Type:** feature
- **Priority:** P0
- **Estimate:** 45 min
- **Rubric / Spec:** C2, C3 · `IDEA.md` §4 paso 3
- **Depends on:** None
- **Paths:** web/src/hud/index.ts, web/src/hud/dock/, web/src/hud/indicator/, web/src/input/keyboard.ts, web/src/input/keyboard.test.ts
- **Reads:** web/src/contracts/index.ts, web/src/core/events.ts, web/src/data/landmarks.ts, web/src/index.css
- **Freeze-Allowed:** no
- **Acceptance:** Una barra horizontal delgada y traslúcida en el borde inferior, con los 8 hitos como pills discretas (`1–8` + nombre corto). La pill del hito activo se ilumina. No tapa la isla ni la ficha y respeta el fondo negro., Click en una pill o teclas `1`–`8` emiten `select-landmark` con su índice. Las flechas siguen emitiendo `swipe`, y el dock sigue el índice activo con `select-landmark` y `swipe`., `hud/index.ts` monta el dock y un stub `hud/indicator/index.ts` (`mountIndicator(root, bus)` que no hace nada todavía), que TCX-023 llenará., No rompe `Enter`, `Espacio`, `M`, `F` ni `+/-`.
- **Tests:** digit_keys_emit_select_landmark_with_index, clicking_a_pill_emits_select_landmark, dock_highlights_active_landmark_after_swipe, hud_mounts_dock_and_indicator
- **Verify:** `npm --prefix web test -- --run src/hud/ src/input/keyboard.test.ts && npm --prefix web run build`
- **Next step:** agregar las teclas `1`–`8` en `web/src/input/keyboard.ts` y su test.

## TCX-022 · Navegación holográfica con gestos: agarrar para rotar, dos manos para zoom, swipe y rieles suaves

- **Type:** feature
- **Priority:** P0
- **Estimate:** 90 min
- **Rubric / Spec:** C2 · `IDEA.md` §4 pasos 2–4
- **Depends on:** None
- **Paths:** web/src/input/gestures.ts, web/src/input/gestures.test.ts, web/src/input/hands.ts, web/src/input/fake-hands.ts, web/src/nav/
- **Reads:** web/src/contracts/index.ts, web/src/core/events.ts, web/src/scene/city.ts, web/src/data/landmarks.ts
- **Freeze-Allowed:** no
- **Acceptance:** Por qué es una sola tarea de 90 min: gestos y cámara comparten la máquina de estados del holograma, y separarlos dejaría un estado a medias en `main`., `hands.ts` detecta hasta 2 manos., **Puño cerrado + mover la mano:** rota la maqueta 360° y la inclina dentro de ángulos seguros, con pan suave acotado al radio del disco y con inercia/damping. La isla nunca sale del cuadro., **Dos manos abriendo o cerrando:** zoom continuo entre la vista de isla y un close-up, con imán suave. Al acercarse a un hito, lo resalta y emite `focus` (la ficha se abre sola); al alejarse emite `unfocus`., **Swipe rápido horizontal:** hito siguiente o anterior, como hoy., `select-landmark` lleva la cámara a ese hito., Tras ~10 s sin manos vuelve suave al auto-tour., El mouse (orbit y zoom acotados) y el teclado siguen activos como respaldo., Emite `gesture-state` (`mode` y `hands`) cada vez que cambia.
- **Tests:** closed_fist_drag_rotates_island_within_safe_tilt, pan_is_clamped_to_island_radius, two_hand_spread_zooms_and_soft_snaps_to_landmark, emits_gesture_state_on_mode_change, select_landmark_moves_camera_to_index
- **Verify:** `npm --prefix web test -- --run src/input/gestures.test.ts src/nav/ && npm --prefix web run build`
- **Next step:** agregar `isClosedFist` y el estado `grab-rotate` en `web/src/input/gestures.ts`, con `FakeHands`.

## TCX-023 · Feedback holográfico: indicador de manos y acción, y haz de luz sobre el hito

- **Type:** feature
- **Priority:** P1
- **Estimate:** 45 min
- **Rubric / Spec:** C2, C1 · `IDEA.md` §4 paso 2
- **Depends on:** TCX-021
- **Uses contract:** TCX-022
- **Paths:** web/src/hud/indicator/, web/src/scene/landmarks/index.ts, web/src/scene/landmarks/beam.ts, web/src/scene/landmarks/landmarks.test.ts
- **Reads:** web/src/contracts/index.ts, web/src/core/events.ts, web/src/index.css, web/src/theme/palette.ts
- **Freeze-Allowed:** no
- **Acceptance:** Un indicador minimalista en una esquina inferior (estilo holograma limpio, sin tapar la maqueta, la ficha ni el dock) muestra en tiempo real 0, 1 o 2 manos y la acción activa (`Rotar`, `Zoom`, `Cambiar hito`, `Tour`), a partir de `gesture-state`., El hito enfocado tiene un anillo pulido y un haz de luz vertical sutil, que se ve bien en Atardecer y en Neón y se apaga con `unfocus`.
- **Tests:** indicator_shows_hand_count_and_action_from_gesture_state, indicator_shows_tour_when_mode_is_auto_tour, beam_appears_on_focus_and_hides_on_unfocus
- **Verify:** `npm --prefix web test -- --run src/hud/indicator/ src/scene/landmarks/landmarks.test.ts && npm --prefix web run build`
- **Next step:** reemplazar el stub `mountIndicator` en `web/src/hud/indicator/index.ts`.
## TCX-024 · Swipe fácil de hacer: detectar por velocidad, con menos recorrido y en la dirección natural

- **Type:** bug
- **Priority:** P0
- **Estimate:** 45 min
- **Rubric / Spec:** C2 · `IDEA.md` §4 paso 3
- **Depends on:** None
- **Paths:** web/src/input/gestures.ts, web/src/input/gestures.test.ts, web/src/input/fake-hands.ts
- **Reads:** web/src/contracts/index.ts, web/src/input/hands.ts
- **Freeze-Allowed:** no
- **Acceptance:** Hoy el swipe exige recorrer ≥ 0.3 del ancho en ≤ 500 ms, con histéresis y enfriamiento de 800 ms, y casi nunca se detecta. Ahora un movimiento lateral natural de ~0.12–0.15 del ancho (o una velocidad lateral sostenida) en ≤ 700 ms dispara el swipe. Funciona con la mano abierta o relajada, nunca con el puño (el puño es para rotar)., La dirección es la natural para quien está frente a la pantalla: mover la mano a SU derecha va al hito siguiente (la webcam no espeja la imagen, así que se invierte el signo de x)., El enfriamiento baja a ~500 ms y no hace falta quedarse quieto para rearmar: basta con que la mano frene o regrese., Una mano quieta, el temblor natural o la palma abierta sostenida no disparan swipes., Los umbrales siguen siendo ajustables en `DEFAULT_GESTURES`.
- **Tests:** natural_lateral_move_of_15_percent_triggers_swipe, moving_hand_to_user_right_goes_to_next, jitter_and_still_open_palm_do_not_swipe, closed_fist_drag_never_swipes, second_swipe_works_after_500ms_without_holding_still
- **Verify:** `npm --prefix web test -- --run src/input/gestures.test.ts && npm --prefix web run build`
- **Next step:** escribir `natural_lateral_move_of_15_percent_triggers_swipe` con `FakeHands` en `web/src/input/gestures.test.ts`.

## TCX-025 · Rotación con el puño fluida: sin trabas ni tirones de la cámara

- **Type:** bug
- **Priority:** P0
- **Estimate:** 60 min
- **Rubric / Spec:** C2 · `IDEA.md` §4
- **Depends on:** None
- **Paths:** web/src/nav/
- **Reads:** web/src/input/gestures.ts, web/src/contracts/index.ts, web/src/data/landmarks.ts
- **Freeze-Allowed:** no
- **Acceptance:** La cámara "se traba en ciertos puntos" al rotar con el puño. Hay que encontrar la causa en `rig.ts` y documentarla en el PR. Candidatos: el imán (`lookGoal.lerp` hacia el hito) peleando con el arrastre, el `clamp` de inclinación cortando en seco, `spinVel` saturando en `MAX_SPIN`, o un salto de ángulo al pasar por ±π., Mientras dura el agarre (`grab-rotate`), el imán, el tour y los snaps se suspenden: la isla sigue a la mano 1:1, con suavizado ligero. Al soltar queda una inercia suave que decae en ~1 s., Los límites de inclinación y de pan frenan con suavidad (resorte) en vez de cortar en seco., El giro es continuo 360° sin saltos al cruzar ±180°., El mouse (arrastrar y rueda) usa el mismo camino y tampoco se traba.
- **Tests:** drag_rotation_is_continuous_across_180_degrees, magnet_is_suspended_while_grabbing, tilt_limit_eases_instead_of_hard_stop, release_leaves_inertia_that_decays_within_1s
- **Verify:** `npm --prefix web test -- --run src/nav/ && npm --prefix web run build`
- **Next step:** reproducir la traba en `web/src/nav/rig.test.ts` con arrastres sucesivos cerca de un hito y medir el yaw por frame.

## TCX-026 · Quitar el blur molesto: tilt-shift apenas en los bordes y sin desenfoque al enfocar

- **Type:** bug
- **Priority:** P0
- **Estimate:** 30 min
- **Rubric / Spec:** C1, C4 · `IDEA.md` §0
- **Depends on:** None
- **Paths:** web/src/scene/tiltshift.ts, web/src/scene/postfx.ts, web/src/scene/postfx.test.ts
- **Reads:** web/src/core/events.ts, web/src/contracts/index.ts
- **Freeze-Allowed:** no
- **Acceptance:** Hoy casi todo el cuadro se ve desenfocado (banda de foco `FOCUS_HALF = 0.18`). Ahora la franja nítida cubre al menos el 70 % central de la altura, y el desenfoque solo aparece suave en el 15 % superior e inferior, con un radio máximo bajo: un efecto de maqueta sutil, no borroso., Con `focus` (zoom a un hito y ficha abierta) el tilt-shift se apaga suavemente, y vuelve con `unfocus`., Si el AO o el bloom están metiendo ruido o desenfoque, se bajan también., Se ve igual de nítido en Atardecer y en Neón.
- **Tests:** sharp_band_covers_70_percent_of_height, edge_blur_radius_is_small, tiltshift_turns_off_on_focus_and_back_on_unfocus
- **Verify:** `npm --prefix web test -- --run src/scene/postfx.test.ts && npm --prefix web run build`
- **Next step:** cambiar `FOCUS_HALF`/`FULL_BLUR_AT` y la fuerza máxima en `web/src/scene/tiltshift.ts`, con su test.
## TCX-027 · Expandir el mapa a un disco de ~4.7 km: descarga OSM por cuadrantes y nueva isla

- **Type:** feature
- **Priority:** P0
- **Estimate:** 90 min
- **Rubric / Spec:** C1 · `IDEA.md` §0
- **Depends on:** None
- **Paths:** web/scripts/, web/public/data/, web/src/scene/city.ts#ISLAND_CENTER,#ISLAND_RADIUS,#MAX_ROOFTOPS
- **Reads:** web/src/contracts/index.ts, web/src/scene/city.ts, web/src/nav/controls.ts
- **Freeze-Allowed:** no
- **Acceptance:** Paso 0 antes de descargar: `git tag pre-expand-cdmx` (local, sin push) y copia de `web/public/data/cdmx-osm.json` en `web/public/data/cdmx-osm.bak.json` (commiteada)., `web/scripts/osm-lib.mjs` divide el BBOX en una cuadrícula 3×3 o 4×4, pausa 2–3 s entre peticiones, reintenta con backoff ante 429/504/timeout y fusiona deduplicando por tipo+ID de OSM., La consulta incluye edificios, calles, parques y bosques (también `relation["leisure"="park"]` multipolígono: Chapultepec 1ª y 2ª sección, Parque México, Parque España) y agua (`natural=water`, lagos de Chapultepec)., El disco (radio 4,500–5,000 m, centro entre Reforma y Juárez) cubre Centro Histórico, Alameda, Juárez, Reforma, Roma Norte/Sur, Condesa, Chapultepec, Polanco/Anzures y Tlatelolco; `ISLAND_CENTER`/`ISLAND_RADIUS` en `city.ts` se ajustan para que >85 % del disco tenga ciudad o parque real (sin bordes vacíos)., `MAX_ROOFTOPS` sube a ~6000 en un solo `InstancedMesh`; los edificios siguen en un mesh fusionado (o chunks si pasa el límite de vértices)., Si Overpass falla tras los reintentos: se restaura `cdmx-osm.bak.json` como `cdmx-osm.json`, la app sigue funcionando y la tarea se entrega con la lógica de cuadrantes probada y el motivo anotado., No se rompen MediaPipe, teclado (`M`, `F`, `+`/`-`, flechas), ficha superior ni Atardecer↔Neón; el fondo sigue `#000000`.
- **Tests:** splits_bbox_into_grid_of_quadrants, merges_and_dedupes_elements_by_osm_id, retries_with_backoff_on_429
- **Verify:** `cd web && node --test scripts/osm-lib.test.mjs && npx tsc --noEmit && npx vitest run && npm run build`
- **Next step:** agregar `splitBbox`/`mergeDedupe`/`fetchWithRetry` en `web/scripts/osm-lib.mjs` con sus tests; luego correr `node web/scripts/fetch-osm.mjs` y reportar peso del JSON y conteos.

## TCX-028 · Cuatro hitos nuevos: Castillo de Chapultepec, Museo de Antropología, Foro Lindbergh y Tres Culturas

- **Type:** feature
- **Priority:** P0
- **Estimate:** 75 min
- **Rubric / Spec:** C2 · `IDEA.md` §0
- **Depends on:** None
- **Paths:** web/src/data/landmarks.ts, web/src/scene/landmarks/procedural.ts, web/src/scene/landmarks/procedural.test.ts, web/src/core/landmarks.test.ts
- **Reads:** web/src/contracts/index.ts, web/src/scene/landmarks/index.ts, web/src/hud/card.ts
- **Freeze-Allowed:** no
- **Acceptance:** `LANDMARKS` pasa de 8 a 12 con Castillo de Chapultepec, Museo Nacional de Antropología, Parque México (Foro Lindbergh) y Plaza de las Tres Culturas (Tlatelolco), con lon/lat reales (marcar "unverified" si no se pudo confirmar)., Cada uno tiene ficha: título, época, resumen de 1 línea y 2–3 datos curiosos cortos, sin inventar cifras dudosas., `procedural.ts` les da modelo propio con paleta arquitectónica realista (cantera, tezontle, concreto, piedra gris; nada chillón) y la misma escala táctil que los 8 actuales., El test de `toHaveLength(8)` pasa a 12 (requiere `uak allow --tests` humano, ya pedido)., El tour y el imán recorren los 12 sin romper la navegación., No se rompen MediaPipe, teclado, ficha superior ni Atardecer↔Neón.
- **Tests:** has_twelve_landmarks_with_unique_ids, new_landmarks_have_card_with_era_and_facts, procedural_builds_model_for_each_new_landmark
- **Verify:** `cd web && npx tsc --noEmit && npx vitest run && npm run build`
- **Next step:** agregar las 4 entradas en `web/src/data/landmarks.ts` y sus builders en `procedural.ts`, con tests.

## TCX-029 · Fachadas más finas: entrepisos, rejilla de ventanas y envejecimiento vertical sin polígonos extra

- **Type:** feature
- **Priority:** P1
- **Estimate:** 60 min
- **Rubric / Spec:** C1, C4 · `IDEA.md` §0
- **Depends on:** None
- **Paths:** web/src/scene/city.ts#buildingMaterial,#exaggerate, web/src/scene/city.test.ts
- **Reads:** web/src/scene/theme.ts, web/src/scene/neon/
- **Freeze-Allowed:** no
- **Acceptance:** Verificar que `exaggerate` aplica `h <= 40 ? h*2.2 : 88 + (h-40)*0.65` (ya existe; solo test si falta)., En `onBeforeCompile` de `buildingMaterial`, solo caras verticales (`abs(vWorldNormal.y) < 0.5`): bandas de entrepiso cada ~3.6 m, rejilla de ventanas definida en edificios >25 m, planta baja algo más oscura y ligera cornisa superior; cero texturas externas y cero polígonos extra., Las ventanas cálidas y las aristas cian del modo Neón siguen iguales., Sin caída de FPS visible (solo aritmética en el fragment shader).
- **Tests:** facade_shader_only_affects_vertical_faces, facade_shader_has_floor_bands_and_window_grid, tall_buildings_are_compressed_above_40m
- **Verify:** `cd web && npx tsc --noEmit && npx vitest run && npm run build`
- **Next step:** extender el `onBeforeCompile` de `buildingMaterial` en `web/src/scene/city.ts` y probar el texto del shader inyectado.

## TCX-030 · Vegetación densa, jacarandas y agua azul-grisácea en Chapultepec y parques

- **Type:** feature
- **Priority:** P1
- **Estimate:** 60 min
- **Rubric / Spec:** C1, C4 · `IDEA.md` §0
- **Depends on:** TCX-027
- **Paths:** web/src/scene/vegetation.ts, web/src/scene/vegetation.test.ts, web/src/scene/theme.ts, web/src/scene/theme.test.ts
- **Reads:** web/src/scene/city.ts, web/public/data/cdmx-osm.json
- **Freeze-Allowed:** no
- **Acceptance:** `MAX_TREES` sube a ~18000 en un solo `InstancedMesh`., Chapultepec, Alameda, Parque México, Parque España y camellones de Reforma quedan densamente poblados con árboles redondeados en 3 tonos verde oliva/salvia y ~12 % jacarandas morado suave., El agua (lagos de Chapultepec) usa un azul-grisáceo sutil que recoge la luz cálida del atardecer, y un tono acorde en Neón; nada chillón., 60 FPS en la laptop de la proyección (reportar FPS medido o riesgo)., No se rompen MediaPipe, teclado, ficha superior ni Atardecer↔Neón; fondo `#000000`.
- **Tests:** max_trees_is_about_18000_single_instanced_mesh, about_12_percent_of_trees_are_jacaranda, water_color_is_muted_blue_grey
- **Verify:** `cd web && npx tsc --noEmit && npx vitest run && npm run build`
- **Next step:** subir `MAX_TREES`, agregar el tono jacaranda en `web/src/scene/vegetation.ts` y ajustar `water` en `theme.ts`, con tests.
## TCX-031 · Rellenar Polanco, Chapultepec y orillas con edificios procedurales a lo largo de calles reales

- **Type:** feature
- **Priority:** P0
- **Estimate:** 2 h
- **Rubric / Spec:** C1 · `IDEA.md` §0
- **Depends on:** None
- **Paths:** web/src/scene/infill.ts, web/src/scene/infill.test.ts, web/src/scene/city.ts#buildCityGeometry,#buildIsland
- **Reads:** web/src/scene/city.ts, web/public/data/cdmx-osm.json, web/src/contracts/index.ts
- **Freeze-Allowed:** no
- **Acceptance:** Diagnóstico ya hecho: OSM no tiene huellas de edificios en Polanco/Anzures, Chapultepec y orillas (≈100 edificios/km² contra ≈1,500 en el centro), pero las calles sí están en todo el disco., `infill.ts` divide el disco en celdas de ~250 m y, donde haya pocos edificios OSM, genera edificios rectangulares a ambos lados de las calles reales (alineados al segmento, retirados del eje según el ancho de la vía), sin invadir parques, agua, calles ni edificios OSM existentes., Determinista (semilla fija): la misma entrada da la misma ciudad., Alturas por zona con paleta y gordura iguales a los OSM: Polanco/Anzures y Reforma más altos (6–20 niveles), colonias residenciales bajas (2–5), y casi nada dentro de Chapultepec salvo lo que OSM ya trae., Los edificios generados se fusionan en el mismo mesh de edificios (chunks si se pasa el límite de vértices), reciben tinacos dentro de `MAX_ROOFTOPS` y usan el mismo material (shader de fachadas y Neón incluidos)., Resultado: más del 85 % del área urbana del disco con densidad visible; reportar cuántos edificios OSM y cuántos generados quedaron, y FPS medido o el riesgo., No se rompen MediaPipe, teclado (`M`, `F`, `+`/`-`, flechas), ficha superior ni modos; fondo `#000000`.
- **Tests:** infill_fills_sparse_cells_along_roads, infill_never_overlaps_parks_water_or_osm_buildings, infill_is_deterministic, infill_respects_zone_heights
- **Verify:** `cd web && npx tsc --noEmit && npx vitest run && npm run build`
- **Next step:** crear `web/src/scene/infill.ts` con `infillBuildings(data)` y sus tests; llamarlo desde `buildCityGeometry`.

## TCX-032 · Cámara sin temblor: quitar el rebote al rotar con gesto y en reposo

- **Type:** bug
- **Priority:** P0
- **Estimate:** 1.5 h
- **Rubric / Spec:** C3 · `IDEA.md` §0
- **Depends on:** None
- **Paths:** web/src/nav/rig.ts, web/src/nav/control.ts, web/src/nav/index.ts, web/src/nav/rig.test.ts, web/src/nav/controls.test.ts, web/src/nav/grab.test.ts, web/src/nav/jitter.test.ts
- **Reads:** web/src/input/, web/src/core/events.ts, web/src/scene/city.ts
- **Freeze-Allowed:** no
- **Acceptance:** Reporte humano: al usar el gesto de rotar, y a veces sin tocar nada, la cámara tiembla como si chocara con algo e intentara pasar una y otra vez., Encontrar la causa real con un test que la reproduzca primero (sospechas: el freno de resorte del borde de la isla de TCX-025 contra el clamp peleando cada frame; límites de pitch/altura/distancia mínima que se corrigen y vuelven a violar; el radio nuevo de 4600 m; ruido de MediaPipe sin zona muerta; tour automático contra el imán)., Arreglo: ninguna componente de la cámara cambia de signo de velocidad en frames consecutivos cuando la entrada es constante o nula; los límites se aplican con amortiguamiento crítico, sin oscilación., El gesto de rotar tiene zona muerta y suavizado para que el ruido de la mano no haga vibrar., En reposo la cámara queda quieta (o en tour suave) sin micro-saltos., No se rompen MediaPipe, teclado (`M`, `F`, `+`/`-`, flechas), imán entre hitos ni tour.
- **Tests:** camera_does_not_oscillate_against_island_edge, camera_is_still_when_idle_without_input, rotate_gesture_noise_is_filtered_by_deadzone, limits_are_critically_damped
- **Verify:** `cd web && npx tsc --noEmit && npx vitest run && npm run build`
- **Next step:** escribir `web/src/nav/jitter.test.ts` simulando 600 frames contra el borde y en reposo, verlo fallar, y corregir `rig.ts`.

## TCX-033 · Hitos: quitar La Utopía y que la lista lleve exactamente al hito que dice

- **Type:** bug
- **Priority:** P0
- **Estimate:** 1 h
- **Rubric / Spec:** C2 · `IDEA.md` §0
- **Depends on:** None
- **Paths:** web/src/data/landmarks.ts, web/src/scene/landmarks/, web/src/core/landmarks.test.ts, web/src/hud/dock/, web/src/hud/index.ts
- **Reads:** web/src/nav/rig.ts, web/src/hud/card.ts, web/src/contracts/index.ts
- **Freeze-Allowed:** no
- **Acceptance:** Decisión humana: La Utopía se elimina por completo (de `LANDMARKS`, de la lista/dock, de su modelo en `procedural.ts` y de cualquier haz o resalte)., Reporte humano: algunos elementos de la lista no muestran el hito que dicen. Auditar la correspondencia nombre → índice → posición de cámara → modelo 3D → ficha para cada hito, en dock, flechas, imán y tour; corregir la causa (orden distinto, índice corrido, id mal emparejado o coordenada equivocada)., Revisar y corregir lon/lat de los 11 hitos restantes contra referencias conocidas (marcar "unverified" lo que no se pueda confirmar)., Test que recorra cada entrada de la lista y compruebe que la cámara y la ficha apuntan al mismo id., El test de cantidad pasa a 11 (cambio de test autorizado por humano)., No se rompen MediaPipe, teclado ni ficha superior.
- **Tests:** dock_item_focuses_same_landmark_id, every_landmark_has_model_card_and_position, la_utopia_is_removed
- **Verify:** `cd web && npx tsc --noEmit && npx vitest run && npm run build`
- **Next step:** escribir el test de correspondencia dock → id, verlo fallar, y corregir.

## TCX-034 · Canvas centrado en la pantalla

- **Type:** bug
- **Priority:** P0
- **Estimate:** 0.5 h
- **Rubric / Spec:** C4 · `IDEA.md` §0
- **Depends on:** None
- **Paths:** web/src/main.ts, web/src/index.css, web/src/core/main.test.ts
- **Reads:** web/src/scene/renderer.ts, web/index.html
- **Freeze-Allowed:** no
- **Acceptance:** El canvas de 1280×720 queda centrado horizontal y verticalmente en cualquier tamaño de ventana o proyector (fondo `#000000` alrededor), sin scroll., La ficha superior, el dock y el indicador siguen en su lugar respecto al canvas., El modo espejo (pepper's ghost) sigue funcionando centrado.
- **Tests:** canvas_is_centered_in_viewport
- **Verify:** `cd web && npx tsc --noEmit && npx vitest run && npm run build`
- **Next step:** centrar el canvas con CSS (grid/place-items o position fixed + translate) en `web/src/index.css`.

## TCX-035 · Modo Holograma: tercer modo con M, el de arranque, pensado para pepper's ghost sobre tul

- **Type:** feature
- **Priority:** P0
- **Estimate:** 3 h
- **Rubric / Spec:** C1, C4 · `IDEA.md` §0
- **Depends on:** TCX-034
- **Paths:** web/src/theme/palette.ts, web/src/scene/theme.ts, web/src/scene/theme.test.ts, web/src/scene/holo.ts, web/src/scene/holo.test.ts, web/src/scene/postfx.ts, web/src/scene/postfx.test.ts, web/src/index.css, web/src/scene/city.ts#buildingMaterial
- **Reads:** web/src/scene/neon/, web/src/scene/vegetation.ts, web/src/scene/traffic.ts, web/src/scene/landmarks/
- **Freeze-Allowed:** no
- **Acceptance:** Contexto: se proyecta sobre tul (pepper's ghost); el negro es transparente y solo se ve lo que emite luz. Objetivo: que parezca una mesa holográfica o un holograma de ciencia ficción, con lenguaje visual propio (no copia de ninguna película)., `M` rota Atardecer → Neón → Holograma → Atardecer, y la app arranca en Holograma., Holograma: escena casi monocroma cian/azul eléctrico con acentos blancos; edificios translúcidos con borde fresnel brillante y aristas luminosas; scanlines horizontales sutiles que suben lento; leve parpadeo/interferencia ocasional (sin marear, respeta reduced motion)., Base de mesa holográfica: el disco con anillo emisivo en el canto, retícula radial tenue en el suelo y un haz/cono de luz suave desde abajo; partículas finas flotando., Calles como líneas de luz, parques en malla de puntos o verde-cian tenue, agua como superficie de líneas; hitos con más brillo para que destaquen., Ficha superior con tokens `data-theme='holo'` en `index.css` (cian sobre negro, legible a 3 m)., Fondo `#000000` puro; bloom ajustado para que el brillo no lave el tul; 60 FPS sin costo extra notable (todo en shaders y materiales, sin geometría pesada nueva)., Atardecer y Neón siguen idénticos., No se rompen MediaPipe, teclado, ficha ni espejo.
- **Tests:** m_cycles_atardecer_neon_holo, app_starts_in_holo, holo_keeps_pure_black_background, holo_building_material_has_fresnel_and_scanlines, reduced_motion_disables_flicker
- **Verify:** `cd web && npx tsc --noEmit && npx vitest run && npm run build`
- **Next step:** agregar `holo` a `ThemeName`/`PALETTES` y el ciclo de 3 en `web/src/scene/theme.ts`, con tests; luego `web/src/scene/holo.ts` con materiales y base.
## TCX-036 · Rework de gestos: activación explícita, cero movimientos fantasma al tocarse la cara o bajar las manos

- **Type:** feature
- **Priority:** P0
- **Estimate:** 3 h
- **Rubric / Spec:** C3 · `IDEA.md` §0
- **Depends on:** None
- **Paths:** web/src/input/gestures.ts, web/src/input/gestures.test.ts, web/src/input/hands.ts, web/src/input/fake-hands.ts, web/src/input/engage.ts, web/src/input/engage.test.ts, web/src/input/filters.ts, web/src/input/filters.test.ts, web/src/hud/indicator/
- **Reads:** web/src/contracts/index.ts, web/src/core/events.ts, web/src/nav/rig.ts, web/src/nav/control.ts
- **Freeze-Allowed:** no
- **Acceptance:** Reporte humano: la UX es mala; algunos gestos no se reconocen y la app se mueve sola cuando alguien se toca la cara, baja las manos o pasa frente a la cámara., Activación explícita: nada mueve la cámara hasta que una mano abierta se sostiene ~0.6 s dentro de la caja de interacción (zona central del cuadro, debajo de la franja de la cara); el indicador muestra inactivo → armando → activo., Se ignoran: manos en la franja superior (cara/pelo), manos que salen por abajo (bajar los brazos), manos pequeñas o lejanas (gente de paso), detecciones de baja confianza o de menos de N cuadros estables (histéresis)., Al soltar (mano sale de la caja, se baja o se pierde ~0.5 s) la cámara frena suave y queda quieta: cero inercia residual ni saltos., Vocabulario claro y distinto: puño cerrado + mover = rotar; dos puños abrir/cerrar = zoom; mano abierta rápida lateral = swipe (umbral de velocidad + cooldown, solo activado); mano abierta sostenida 1 s = hold-open como hoy., Filtro One Euro (o equivalente) y zona muerta en las posiciones para quitar temblor de la mano., Nuevo gesto para voz: pellizco (pulgar + índice) sostenido 0.8 s estando activado dispara `window.dispatchEvent(new CustomEvent('tcx:voice-gesture'))` (sin tocar contratos); lo consume TCX-037., Tests con cuadros sintéticos: tocarse la cara, bajar las manos, persona de paso, mano temblorosa y cada gesto válido., No se rompen teclado, puente Kinect (mismos eventos), imán ni tour; no tocar `web/src/contracts/` (tipos locales si hacen falta).
- **Tests:** face_touch_does_not_move_camera, lowering_hands_disengages_without_drift, passerby_small_hand_is_ignored, engage_requires_open_palm_hold, fist_drag_rotates_smoothly, pinch_hold_emits_voice_gesture, one_euro_filter_removes_jitter
- **Verify:** `cd web && npx tsc --noEmit && npx vitest run && npm run build`
- **Next step:** escribir `engage.test.ts` con cuadros sintéticos de cara/bajar manos, verlos fallar, e implementar `engage.ts` + filtros en `gestures.ts`.

## TCX-037 · Preguntas por voz a Claude sobre el hito abierto

- **Type:** feature
- **Priority:** P0
- **Estimate:** 3 h
- **Rubric / Spec:** C2 · `IDEA.md` §0
- **Depends on:** None
- **Paths:** web/vite.config.ts, web/scripts/ask-proxy.mjs, web/scripts/ask-proxy.test.ts, web/src/voice/, web/.env.example, web/src/main.ts
- **Reads:** web/src/data/landmarks.ts, web/src/contracts/index.ts, web/src/core/events.ts, web/src/hud/card.ts, web/src/index.css
- **Freeze-Allowed:** no
- **Acceptance:** Decisión humana: solo voz con IA; habrá internet estable en el lugar., Con un hito abierto (evento `focus`), el gesto `tcx:voice-gesture` (CustomEvent en `window` que emite TCX-036) o la tecla `V` activan el micrófono; Web Speech API en `es-MX`, transcripción en vivo, termina con silencio o a los 8 s; `V`/el gesto otra vez cancela., Proxy en el servidor de Vite (`configureServer` y `configurePreviewServer`, funciona con `npm run dev` y `vite preview`): `POST /api/ask` con `{landmarkId, question}`; la clave sale de `ANTHROPIC_API_KEY` en `web/.env` vía `loadEnv` SIN prefijo `VITE_`, así nunca llega al bundle; `web/.env.example` documenta la variable sin valor., Llamada con `fetch` directo a `https://api.anthropic.com/v1/messages` (sin SDK ni dependencias nuevas, no tocar `package.json`/`package-lock.json`), modelo `claude-haiku-5-5` configurable con `ANTHROPIC_MODEL`, `max_tokens` ~300, timeout 12 s., System prompt en español con los datos de la ficha del hito como contexto: respuestas de 2–3 frases para leerse a 3 m, tono de museo, sin inventar fechas ni cifras (si no sabe, lo dice), rechaza temas fuera de CDMX/historia con amabilidad., Respuesta en un panel propio bajo la ficha (`web/src/voice/voice.css`, estilos para Atardecer, Neón y `[data-theme='holo']`) y leída en voz con `speechSynthesis` es-MX; estados visibles: escuchando / pensando / respondiendo / error., Límites: pregunta ≤ 200 caracteres, una pregunta a la vez, cooldown 3 s; errores de red/clave/micrófono muestran un mensaje amable y la app sigue funcionando., Seguridad: los agentes NUNCA leen ni imprimen `web/.env`; los tests usan un `fetch` falso y no gastan API., No se rompen MediaPipe, teclado, ficha, tour ni modos; fondo `#000000`.
- **Tests:** proxy_reads_key_from_env_not_vite_prefix, proxy_builds_prompt_with_landmark_context, proxy_rejects_long_or_empty_question, proxy_times_out_gracefully, voice_starts_only_when_landmark_focused, v_key_toggles_listening, answer_panel_shows_states
- **Verify:** `cd web && npx tsc --noEmit && npx vitest run && npm run build`
- **Next step:** escribir `web/scripts/ask-proxy.test.ts` con fetch falso, verlo fallar, implementar `ask-proxy.mjs` y registrarlo como plugin en `web/vite.config.ts`.

## TCX-038 · Voz: Haiku 5.5 piensa por defecto y con max_tokens 300 no deja texto (stop_reason max_tokens) → thinking disabled + effort low + max_tokens 1024 + manejar stop_reason; errores de dictado con mensaje por código (network = navegador sin dictado, usa Chrome) (follow-up of TCX-037)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** TCX-037
- **Follow-up of:** TCX-037
- **Paths:** web/vite.config.ts, web/scripts/ask-proxy.mjs, web/scripts/ask-proxy.test.ts, web/src/voice/, web/.env.example, web/src/main.ts
- **Freeze-Allowed:** no
- **Acceptance:**
  - Voz: Haiku 5.5 piensa por defecto y con max_tokens 300 no deja texto (stop_reason max_tokens) → thinking disabled + effort low + max_tokens 1024 + manejar stop_reason; errores de dictado con mensaje por código (network = navegador sin dictado, usa Chrome)
- **Verify:** `cd web && npx tsc --noEmit && npx vitest run && npm run build`

## TCX-039 · Cámara choca al rotar: en focused orbitGoal=yaw persigue la isla y deshace el giro (rig.ts:316); la zona muerta de drag acumula y suelta a saltos de 0.02 rad (rig.ts:357-361) → giro continuo suavizado y órbita fija al enfocar (follow-up of TCX-032)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** TCX-032
- **Follow-up of:** TCX-032
- **Paths:** web/src/nav/rig.ts, web/src/nav/control.ts, web/src/nav/index.ts, web/src/nav/rig.test.ts, web/src/nav/controls.test.ts, web/src/nav/grab.test.ts, web/src/nav/jitter.test.ts
- **Freeze-Allowed:** no
- **Acceptance:**
  - Cámara choca al rotar: en focused orbitGoal=yaw persigue la isla y deshace el giro (rig.ts:316); la zona muerta de drag acumula y suelta a saltos de 0.02 rad (rig.ts:357-361) → giro continuo suavizado y órbita fija al enfocar
- **Verify:** `cd web && npx tsc --noEmit && npx vitest run && npm run build`

## TCX-040 · Voz con búsqueda web: Sonnet 5.5 + web_search_20260209 (máx 2 búsquedas, ubicación CDMX), thinking between_tools, effort low, max_tokens 1024, timeout 25 s, pause_turn reenviado; prompt usa conocimiento general y busca solo para datos recientes/listas; con modelo claude-haiku-* sin tools y thinking disabled; quitar el max_tokens 300 cuando hay ANTHROPIC_MODEL; panel muestra Buscando… tras 3 s (follow-up of TCX-038)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** TCX-038
- **Follow-up of:** TCX-038
- **Paths:** web/vite.config.ts, web/scripts/ask-proxy.mjs, web/scripts/ask-proxy.test.ts, web/src/voice/, web/.env.example, web/src/main.ts
- **Freeze-Allowed:** no
- **Acceptance:**
  - Voz con búsqueda web: Sonnet 5.5 + web_search_20260209 (máx 2 búsquedas, ubicación CDMX), thinking between_tools, effort low, max_tokens 1024, timeout 25 s, pause_turn reenviado; prompt usa conocimiento general y busca solo para datos recientes/listas; con modelo claude-haiku-* sin tools y thinking disabled; quitar el max_tokens 300 cuando hay ANTHROPIC_MODEL; panel muestra Buscando… tras 3 s
- **Verify:** `cd web && npx tsc --noEmit && npx vitest run && npm run build`
## TCX-041 · Base de conocimiento curada y con fuentes para los 11 hitos

- **Type:** feature
- **Priority:** P0
- **Estimate:** 2 h
- **Rubric / Spec:** C2 · `IDEA.md` §0
- **Depends on:** None
- **Paths:** web/src/data/knowledge/, web/src/data/knowledge.test.ts
- **Reads:** web/src/data/landmarks.ts
- **Freeze-Allowed:** no
- **Acceptance:** Reporte humano: la IA contesta muy pocas preguntas ("no tengo en mi ficha el nombre del arquitecto")., Un archivo `web/src/data/knowledge/<id>.md` por cada uno de los 11 hitos de `LANDMARKS` más `cdmx.md` (contexto general de la ciudad), en español., Cada archivo cubre, en secciones cortas: historia y fechas clave; autores (arquitectos, ingenieros, artistas, urbanistas); construcción y materiales; eventos y personajes notables (por ejemplo artistas que se han presentado en Bellas Artes, murales y sus autores); transformaciones y sismos; curiosidades; cómo visitarlo hoy. Entre 500 y 1200 palabras., Cada dato sale de fuentes reales consultadas en la web (Wikipedia en español/inglés, INAH, INBAL, Gobierno CDMX, sitios oficiales de cada recinto); al final de cada archivo, sección `## Fuentes` con las URLs realmente usadas. Nada inventado: lo que no se pudo confirmar va marcado "(sin verificar)" o se omite., Test: hay un archivo por cada id de `LANDMARKS`, cada uno con al menos 8 datos y al menos 2 URLs en Fuentes, y ninguno pasa de 1500 palabras., Solo datos (Markdown); no toca código de la app.
- **Tests:** knowledge_file_exists_for_every_landmark, knowledge_files_have_sources, knowledge_files_within_size
- **Verify:** `cd web && npx tsc --noEmit && npx vitest run && npm run build`
- **Next step:** escribir `web/src/data/knowledge.test.ts`, verlo fallar, e investigar hito por hito con búsqueda web.

## TCX-042 · Conectar la base de conocimiento a las respuestas de voz

- **Type:** feature
- **Priority:** P0
- **Estimate:** 1 h
- **Rubric / Spec:** C2 · `IDEA.md` §0
- **Depends on:** TCX-040, TCX-041
- **Paths:** web/scripts/ask-proxy.mjs, web/scripts/ask-proxy.test.ts, web/scripts/knowledge.mjs, web/scripts/knowledge.test.ts
- **Reads:** web/src/data/knowledge/, web/src/data/landmarks.ts, web/vite.config.ts
- **Freeze-Allowed:** no
- **Acceptance:** El proxy carga `web/src/data/knowledge/<id>.md` del hito enfocado más `cdmx.md` (lectura de disco al arrancar el servidor, en caché) y los pone en el system prompt como bloque con `cache_control: {type: 'ephemeral'}` (texto estable primero, la pregunta al final)., El prompt manda: responde primero con la base de conocimiento, luego con tu conocimiento general de CDMX, y usa la búsqueda web (si el modelo la tiene) solo para lo que no esté ahí; nunca digas "no está en mi ficha"; si de verdad no sabes, ofrece un dato relacionado que sí sepas., Si falta el archivo de un hito, sigue funcionando con la ficha como hoy., Tests con fetch falso: el system incluye el texto del hito correcto y `cdmx.md`, lleva `cache_control`, y un hito sin archivo no rompe.
- **Tests:** system_prompt_includes_landmark_knowledge, knowledge_block_is_cached, missing_knowledge_falls_back_to_card
- **Verify:** `cd web && npx tsc --noEmit && npx vitest run && npm run build`
- **Next step:** escribir `web/scripts/knowledge.test.ts` con un directorio temporal, verlo fallar, e implementar `knowledge.mjs`.

## TCX-043 · UI editorial de museo: ficha, respuesta de la IA y lista de hitos sin cajas

- **Type:** feature
- **Priority:** P0
- **Estimate:** 3 h
- **Rubric / Spec:** C4 · `IDEA.md` §0
- **Depends on:** TCX-040
- **Paths:** web/DESIGN.md, web/src/hud/card.ts, web/src/hud/card.css, web/src/hud/card.test.ts, web/src/hud/hud-styles.test.ts, web/src/hud/dock/, web/src/voice/, web/src/index.css, web/public/fonts/
- **Reads:** web/src/scene/theme.ts, web/src/theme/palette.ts, web/src/hud/indicator/
- **Freeze-Allowed:** no
- **Acceptance:** Decisión humana: dirección "Editorial de museo". Hoy la ficha y el panel de respuesta se ven poco profesionales ("AI slop": cajas oscuras con borde, etiqueta de estado en cian, texto genérico)., Contexto: proyección sobre tul (pepper's ghost); el negro es transparente, así que nada de cajas con fondo ni bordes de tarjeta: texto que flota con contraste propio., Primero actualizar la receta de la ficha/respuesta/dock en `web/DESIGN.md` con esta dirección; luego construir desde ahí., Ficha: nombre del hito en serif de exhibición grande, año como cifra grande alineada a la derecha, filete fino de 1 px, época en versalitas con tracking, 1 línea de resumen y 2 datos separados por un divisor vertical; jerarquía clara, legible a 3 m en 1280×720., Respuesta de la IA: como subtítulo de documental en el tercio inferior, centrada, sin recuadro, entre comillas tipográficas, máximo ~3 líneas con ancho de medida cómodo; arriba en pequeño y tenue la pregunta transcrita ("— ¿quién la diseñó?"); estados escuchando/buscando/pensando como una línea discreta animada (sin palabras en mayúscula tipo "Respondiendo"); errores en el mismo tono., Lista de hitos (dock): números y nombres en versalitas pequeñas, el activo marcado con un filete, no con una píldora de color., Máximo 2 familias tipográficas con licencia OFL, servidas desde `web/public/fonts/` (sin depender de Google Fonts en vivo)., Funciona y se ve bien en Atardecer, Neón y Holograma (tokens por `data-theme`); fondo `#000000`., Movimiento: entradas cortas (≤250 ms) con opacidad/desplazamiento leve; respeta reduced motion., Capturas en `.uak-shots/TCX-043/` (1280 y 390) de: ficha abierta, respuesta de la IA y estado escuchando, y veredicto `VERDICT: SHIP` del subagente design-critic; si el subagente no puede correr, marca BLOCKED con el error exacto (no escribas tú el veredicto)., No se rompen teclado, gestos, voz ni modos.
- **Tests:** card_renders_editorial_hierarchy, answer_renders_as_caption_without_box, dock_marks_active_with_rule, themes_have_card_tokens, fonts_are_self_hosted
- **Verify:** `cd web && npx tsc --noEmit && npx vitest run && npm run build`
- **Next step:** reescribir la receta en `web/DESIGN.md`, luego `card.css` y `voice.css`, con capturas de Playwright para comparar.
## TCX-044 · Sin degradados, mapa a pantalla completa (tecla P) y badge de manos más pequeño

- **Type:** feature
- **Priority:** P0
- **Estimate:** 1.5 h
- **Rubric / Spec:** C4 · `IDEA.md` §0
- **Depends on:** None
- **Paths:** web/DESIGN.md, web/src/index.css, web/src/hud/card.css, web/src/hud/hud-styles.test.ts, web/src/hud/indicator/, web/src/main.ts, web/src/main.test.ts, web/src/layout.ts, web/src/layout.test.ts, web/src/input/keyboard.ts, web/src/input/keyboard.test.ts, web/src/scene/postfx.ts, web/src/scene/postfx.test.ts
- **Reads:** web/src/nav/rig.ts, web/src/contracts/index.ts, web/src/hud/card.ts, web/src/hud/dock/, web/src/voice/voice.css
- **Freeze-Allowed:** no
- **Acceptance:** Reporte humano: no le gusta nada el degradado/viñeta negra de abajo hacia arriba; quiere que el mapa pueda usar toda la ventana del navegador y no solo el recuadro de 1280×720; el badge "x manos" es demasiado grande., Quitar por completo el degradado inferior (`#app::before` en `web/src/index.css`) y el superior (`.tcx-hud-top` en `web/src/hud/card.css`); ningún `linear-gradient`/`radial-gradient` de viñeta en el HUD. El contraste del texto se resuelve con color/peso/`text-shadow` sutil, nunca con fondos., Tecla `P` alterna entre "recuadro 1280×720 centrado" (como hoy) y "pantalla completa": `#app` ocupa todo el viewport (100vw×100vh), el renderer, el composer de postfx y `camera.aspect` (+ `updateProjectionMatrix`) se ajustan al tamaño real y siguen el `resize` de la ventana; nada se deforma ni se estira., El modo se recuerda en `localStorage` (envuelto en try/catch) y también se puede forzar con `?full=1` en la URL; por defecto queda el recuadro (no cambia la calibración del proyector)., Implementar el cambio de layout en `web/src/layout.ts` (lógica pura testeable: tamaño objetivo según modo y ventana) y conectarlo desde `main.ts`/`keyboard.ts` sin tocar `web/src/contracts/` (evento DOM local o `CustomEvent`, igual que el espejo con F)., Ficha, dock, respuesta de la IA e indicador quedan bien colocados en ambos modos (siguen anclados a `#app`)., Badge del indicador (manos/acción/activación) más pequeño y discreto: ~14–16 px de texto, padding mínimo, sin píldora con borde de color grueso; sigue legible y sigue mostrando inactivo/armando/activo., Actualizar `web/DESIGN.md` (sin degradados; indicador compacto; modo pantalla completa)., Capturas en `.uak-shots/TCX-044/` (1280 y 390, y una a 1920×1080 en pantalla completa) y `critic.txt` con `VERDICT: SHIP` del subagente design-critic; si el subagente no puede correr, marca BLOCKED con el error exacto (no escribas tú el veredicto)., No se rompen MediaPipe, teclado (M, F, +/-, flechas, V), ficha, voz ni modos; fondo `#000000`.
- **Tests:** no_bottom_or_top_gradient_in_hud, p_key_toggles_full_viewport, full_mode_resizes_renderer_and_camera_aspect, full_mode_persists_and_url_param, indicator_badge_is_compact
- **Verify:** `cd web && npx tsc --noEmit && npx vitest run && npm run build`
- **Next step:** escribir `web/src/layout.test.ts` y el test de estilos sin degradado, verlos fallar, quitar los degradados e implementar `layout.ts` + tecla P.

## TCX-045 · Cámara sin saltos al tocar: engage() en rig.ts pone userZoom=true con zoomT=0 y panOffset=0, así que al primer puño/pan/zoom desde snapped, tour o un hito la cámara sale disparada a la vista de isla completa (choque visible en video/ a 1.5 s y 3.4 s). Arreglo: drag (rotar/inclinar) NO activa freeView; pan y zoom entran a freeView continuos, inicializando zoomT y panOffset para que distGoal y lookGoal coincidan con distance y look actuales; además el cambio de index por nearest() en zoom no debe saltar lookGoal. Tests nuevos: first_grab_does_not_jump_camera, first_zoom_continues_from_current_view, nearest_switch_is_continuous (posición de cámara entre cuadros con delta acotado). (follow-up of TCX-039)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** TCX-039
- **Follow-up of:** TCX-039
- **Paths:** web/src/nav/rig.ts, web/src/nav/control.ts, web/src/nav/index.ts, web/src/nav/rig.test.ts, web/src/nav/controls.test.ts, web/src/nav/grab.test.ts, web/src/nav/jitter.test.ts
- **Freeze-Allowed:** no
- **Acceptance:**
  - Cámara sin saltos al tocar: engage() en rig.ts pone userZoom=true con zoomT=0 y panOffset=0, así que al primer puño/pan/zoom desde snapped, tour o un hito la cámara sale disparada a la vista de isla completa (choque visible en video/ a 1.5 s y 3.4 s). Arreglo: drag (rotar/inclinar) NO activa freeView; pan y zoom entran a freeView continuos, inicializando zoomT y panOffset para que distGoal y lookGoal coincidan con distance y look actuales; además el cambio de index por nearest() en zoom no debe saltar lookGoal. Tests nuevos: first_grab_does_not_jump_camera, first_zoom_continues_from_current_view, nearest_switch_is_continuous (posición de cámara entre cuadros con delta acotado).
- **Verify:** `cd web && npx tsc --noEmit && npx vitest run && npm run build`
## TCX-046 · Voz con personalidad: respuestas leídas con ElevenLabs y respaldo a la voz del navegador

- **Type:** feature
- **Priority:** P1
- **Estimate:** 1.5 h
- **Rubric / Spec:** C2 · `IDEA.md` §0
- **Depends on:** None
- **Paths:** web/scripts/tts-proxy.mjs, web/scripts/tts-proxy.test.ts, web/vite.config.ts, web/.env.example, web/src/voice/voice.ts, web/src/voice/voice.test.ts, web/src/voice/tts.ts, web/src/voice/tts.test.ts
- **Reads:** web/scripts/ask-proxy.mjs, web/src/voice/voice.css
- **Freeze-Allowed:** no
- **Acceptance:** Decisión humana: leer las respuestas de la IA con ElevenLabs para darle más personalidad; el humano crea la cuenta (plan gratis, ~10k créditos/mes) y pone la clave él mismo en `web/.env`., Proxy en el servidor de Vite (mismo patrón que `ask-proxy.mjs`: plugin con `configureServer` y `configurePreviewServer`, registrado en `web/vite.config.ts` junto a `askProxy`): `POST /api/tts` con `{text}` (≤ 600 caracteres) devuelve `audio/mpeg`; clave en `ELEVENLABS_API_KEY`, voz en `ELEVENLABS_VOICE_ID` y modelo en `ELEVENLABS_MODEL` (por defecto `eleven_flash_v2_5`), leídos con `loadEnv(mode, dir, '')` SIN prefijo `VITE_`, así nunca llegan al bundle., Llamada con `fetch` directo a `https://api.elevenlabs.io/v1/text-to-speech/{voice_id}` (header `xi-api-key`, `output_format` mp3 de baja latencia), sin SDK ni dependencias nuevas (no tocar `package.json`/`package-lock.json`); timeout 8 s., Caché en memoria del servidor por texto (LRU ~50 entradas): una respuesta repetida no gasta créditos., Sin clave, sin voz configurada, 401/402/429 (créditos agotados), error de red o timeout: responde un error JSON y el cliente cae a `speechSynthesis` es-MX como hoy; la demo nunca se queda muda ni muestra un error por esto., Cliente (`web/src/voice/tts.ts`): reproduce el mp3 con `Audio`/`HTMLAudioElement`, cancela el audio anterior al hacer una nueva pregunta o al pulsar V/gesto, y el texto de la respuesta se muestra igual que hoy (el audio no bloquea el subtítulo)., `web/.env.example` documenta `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID` y `ELEVENLABS_MODEL` sin valores, con una línea de cómo elegir una voz en español mexicano de la biblioteca., Seguridad: los agentes NUNCA leen ni imprimen `web/.env`; los tests usan `fetch` falso y no gastan créditos; nunca crear cuentas ni pagar., No se rompen la voz con Claude, la búsqueda web, teclado, gestos, ficha ni modos.
- **Tests:** tts_proxy_reads_key_from_env_not_vite_prefix, tts_proxy_rejects_long_or_empty_text, tts_proxy_caches_repeated_text, tts_proxy_errors_on_quota_or_timeout, client_falls_back_to_speech_synthesis, new_question_cancels_previous_audio
- **Verify:** `cd web && npx tsc --noEmit && npx vitest run && npm run build`
- **Next step:** escribir `web/scripts/tts-proxy.test.ts` con fetch falso, verlo fallar, implementar `tts-proxy.mjs` y registrarlo en `web/vite.config.ts`.

## TCX-047 · ElevenLabs no suena en Safari: /api/tts sí devuelve audio/mpeg (probado con curl), pero audio.play() en tts.ts corre segundos después de la tecla V (tras Claude + TTS), fuera de la activación de usuario, Safari lo bloquea (NotAllowedError) y cae a speechSynthesis. Arreglo: desbloquear audio en la primera interacción (keydown/pointerdown/touchstart, incluida V) con un AudioContext reanudado ahí, y reproducir el mp3 con decodeAudioData + AudioBufferSource (o un único HTMLAudioElement reutilizado ya desbloqueado con un clip silencioso); console.warn con el motivo cuando se use el respaldo. Tests nuevos: audio_unlocks_on_first_interaction, plays_elevenlabs_after_async_answer_without_fallback, fallback_logs_reason. (follow-up of TCX-046)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** TCX-046
- **Follow-up of:** TCX-046
- **Paths:** web/scripts/tts-proxy.mjs, web/scripts/tts-proxy.test.ts, web/vite.config.ts, web/.env.example, web/src/voice/voice.ts, web/src/voice/voice.test.ts, web/src/voice/tts.ts, web/src/voice/tts.test.ts
- **Freeze-Allowed:** no
- **Acceptance:**
  - ElevenLabs no suena en Safari: /api/tts sí devuelve audio/mpeg (probado con curl), pero audio.play() en tts.ts corre segundos después de la tecla V (tras Claude + TTS), fuera de la activación de usuario, Safari lo bloquea (NotAllowedError) y cae a speechSynthesis. Arreglo: desbloquear audio en la primera interacción (keydown/pointerdown/touchstart, incluida V) con un AudioContext reanudado ahí, y reproducir el mp3 con decodeAudioData + AudioBufferSource (o un único HTMLAudioElement reutilizado ya desbloqueado con un clip silencioso); console.warn con el motivo cuando se use el respaldo. Tests nuevos: audio_unlocks_on_first_interaction, plays_elevenlabs_after_async_answer_without_fallback, fallback_logs_reason.
- **Verify:** `cd web && npx tsc --noEmit && npx vitest run && npm run build`
## TCX-048 · Optimizar el render: más FPS sin cambiar el look

- **Type:** feature
- **Priority:** P0
- **Estimate:** 2 h
- **Rubric / Spec:** C3 · `IDEA.md` §0
- **Depends on:** None
- **Paths:** web/src/scene/postfx.ts, web/src/scene/postfx.test.ts, web/src/scene/tiltshift.ts, web/src/scene/city.ts, web/src/scene/city.test.ts, web/src/scene/vegetation.ts, web/src/scene/vegetation.test.ts, web/src/scene/traffic.ts, web/src/scene/traffic.test.ts, web/src/scene/renderer.ts, web/src/perf/, web/scripts/bench.mjs
- **Reads:** web/src/main.ts, web/src/scene/holo.ts, web/src/scene/theme.ts, web/src/nav/rig.ts, web/src/contracts/index.ts
- **Freeze-Allowed:** no
- **Acceptance:** Decisión humana: optimizar la app en vez de un "modo rendimiento"; el look (Atardecer, Neón, Holograma) no debe cambiar a simple vista., Medir primero: `web/src/perf/` agrega un medidor de tiempo de cuadro (media y p95 en ms, FPS) que solo aparece con `?stats=1` en la URL (sin tocar `main.ts`: se monta desde `renderer.ts` o `postfx.ts`), y `web/scripts/bench.mjs` abre la app con Playwright (Chromium con GPU, ventana 1280×720, `?stats=1`), corre 3 recorridos fijos (isla completa en tour, hito enfocado, giro con teclado) y escribe la media/p95 de cada uno; correrlo ANTES y DESPUÉS y poner ambas tablas en el PR., Postproceso (lo más caro hoy): N8AO a media resolución (`halfRes`) con menos muestras (`aoSamples`/`denoiseSamples` ajustados) manteniendo la intensidad visual; unir bloom+exposición+tone mapping+tilt-shift en el menor número de `EffectPass` posible; `frameBufferType` y tamaño de buffers revisados; sin cambiar los presets de cada tema., Geometría: partir la malla única de edificios en mosaicos (p. ej. rejilla de 6×6–8×8) con su `boundingSphere` para que el frustum culling descarte lo que no se ve al enfocar un hito; sin cambiar colores, alturas ni el shader de fachadas; árboles y tráfico sin trabajo de CPU innecesario por cuadro (no recalcular lo estático, `needsUpdate` solo donde cambia)., Nada de calidad perceptible perdida: capturas antes/después de los 3 temas (isla completa y un hito enfocado) en `.uak-shots/TCX-048/`; la diferencia se describe en el PR; si algo se ve distinto, se revierte ese cambio., Meta: al menos 30 % menos tiempo de cuadro medio en el recorrido de isla completa en la misma máquina, o reportar honestamente cuánto se logró y qué limita., Tests: el medidor calcula media/p95 bien con tiempos sintéticos; el composer tiene N8AO en `halfRes` y el número esperado de pases; la ciudad se parte en N mosaicos que cubren los mismos edificios (mismo total de vértices) cada uno con bounding sphere., No se rompen MediaPipe, teclado (M, F, P, +/-, flechas, V), ficha, voz, cámara ni modos; fondo `#000000`; no tocar `web/src/contracts/` ni `package.json`/`package-lock.json`.
- **Tests:** frame_meter_reports_mean_and_p95, composer_uses_half_res_ao_and_merged_passes, city_tiles_cover_all_buildings_with_bounds
- **Verify:** `cd web && npx tsc --noEmit && npx vitest run && npm run build`
- **Next step:** escribir `web/src/perf/meter.ts` + test y `web/scripts/bench.mjs`, medir la línea base, luego postproceso y mosaicos midiendo después de cada cambio.
