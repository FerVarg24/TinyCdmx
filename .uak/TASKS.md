# TASKS · stateless backlog

State lives on the `claims` branch (`uak status`); this file holds only tasks. IDs are `TCX-NNN`.
Priority is `P0/P1/P2`. Type is `setup/contract/spike/feature/bug/integration/demo/docs`. Check the graph with `uak graph`.

Notas del plan (Tiny CDMX):
- App en `web/`: TypeScript + Vite + three.js + postprocessing + n8ao + `@mediapipe/tasks-vision`. Tests con Vitest (`npm --prefix web test -- --run <archivo>`).
- 100% local y offline: no hay deploy en la nube (se corre `npm --prefix web run build` y se sirve `web/dist/` en la laptop de la instalación).
- Sin landing page (decisión del humano en `IDEA.md` §9). El design lock es ligero: estética 3D + HUD flotante.
- TCX-001 hace Setup + Contract en una sola tarea: deja `web/src/main.ts` cableado y un stub `init(ctx)` en cada módulo de feature, así cada tarea solo reemplaza su propio archivo y nadie toca `main.ts`.

## TCX-001 · Esqueleto Vite + contrato: pantalla negra 1280×720 con los módulos cableados

- **Type:** setup
- **Priority:** P0
- **Estimate:** 60 min
- **Rubric / Spec:** C3 · `IDEA.md` §5, §6
- **Depends on:** None
- **Paths:** web/package.json, web/package-lock.json, web/vite.config.ts, web/tsconfig.json, web/index.html, web/src/main.ts, web/src/core/, web/src/contracts/, web/src/data/landmarks.ts, web/src/fixtures/, web/src/scene/renderer.ts, web/src/scene/city.ts, web/src/scene/vegetation.ts, web/src/scene/traffic.ts, web/src/scene/postfx.ts, web/src/scene/theme.ts, web/src/scene/landmarks/index.ts, web/src/nav/index.ts, web/src/input/hands.ts, web/src/input/keyboard.ts, web/src/hud/index.ts, .github/workflows/
- **Freeze-Allowed:** no
- **Acceptance:**
  - `npm --prefix web run dev` abre una página 1280×720 sin scroll, fondo `#000000`, sin errores en consola.
  - Todas las dependencias previsibles quedan en `web/package.json` de una vez: `three`, `@types/three`, `postprocessing`, `n8ao`, `@mediapipe/tasks-vision`, `vite`, `typescript`, `vitest`, `jsdom`.
  - Contrato en `web/src/contracts/`: tipos `Landmark`, `OsmData` (edificios, parques, calles), `AppEvent` (`hand-detected`, `hand-lost`, `swipe`, `hold-open`, `focus`, `unfocus`, `theme-toggle`, `mirror-toggle`, `brightness`, `demo-toggle`) y `FeatureModule { init(ctx) }` con `ctx = { scene, camera, renderer, bus, data, config }`.
  - Bus de eventos tipado en `web/src/core/events.ts` y `web/src/data/landmarks.ts` con los 8 hitos (id, nombre, años, lat/lon reales, texto ≤ 2 líneas).
  - Fixture `web/src/fixtures/osm-mini.json` (≈ 30 edificios, 1 parque, Reforma y Juárez) que cumple `OsmData`.
  - Cada módulo de feature de `Paths` existe como stub que exporta `init(ctx)` sin hacer nada, y `main.ts` los llama en orden.
  - Por qué es una sola tarea con tantos `Paths`: casi todos son stubs vacíos de una línea que existen para que `main.ts` quede cableado una sola vez; así, en la ola 2, nueve tareas trabajan en paralelo sin tocar `main.ts` ni un archivo compartido.
  - CI de GitHub corre `npm --prefix web ci && npm --prefix web test -- --run && npm --prefix web run build`.
- **Tests:** landmarks_has_eight_entries_with_coordinates_inside_cdmx, bus_delivers_typed_events_to_subscribers, osm_fixture_matches_contract, main_initializes_every_feature_module_once
- **Verify:** `npm --prefix web ci && npm --prefix web test -- --run && npm --prefix web run build`
- **Next step:** `npm create vite@latest web -- --template vanilla-ts`, luego escribir `web/src/contracts/index.ts`.

## TCX-002 · Design lock ligero: estética 3D de los dos modos y el HUD flotante

- **Type:** docs
- **Priority:** P0
- **Estimate:** 45 min
- **Rubric / Spec:** C1, C4 · `IDEA.md` §0
- **Depends on:** None
- **Paths:** web/DESIGN.md, web/src/index.css, web/src/lib/ui/, web/src/theme/palette.ts, web/public/design-lock/
- **Freeze-Allowed:** no
- **Acceptance:**
  - Corrido con `/uak-design-lock`, en versión ligera: sin variantes de landing ni pantallas de app web.
  - No bloquea a nadie y no espera al humano (corre de noche): el agente genera 2–3 direcciones con capturas, elige una provisional apegada a la referencia 1 (Tiny Kathmandu) para Atardecer y a la 3 (Tron) para Neón, la registra con `uak decision` y la deja en `web/DESIGN.md`. El humano la confirma o la cambia en la mañana; las tareas de escena leen `palette.ts` y se ajustan solas.
  - `web/DESIGN.md` fija: fondo `#000000`, paletas de Atardecer Maqueta y Noche Neón, la tipografía de la ficha (legible a 3 m en 1280×720) y el layout de la ficha anclada en la franja superior (nunca al centro, por la franja oscura de la pared).
  - `web/src/theme/palette.ts` exporta las dos paletas como constantes que leen las tareas de escena.
  - `web/src/lib/ui/` tiene el componente de ficha (titular, año, ≤ 2 líneas, fondo oscuro sólido) en HTML/CSS sin framework.
  - Capturas a 1280×720 en `web/public/design-lock/screens/`.
- **Test-First: no** (dirección visual y tokens: se valida con capturas y `uak lint`)
- **Verify:** `test -s web/DESIGN.md && ls web/public/design-lock/screens/*-1280.png && bash .uak/bin/uak lint`
- **Next step:** `/uak-design-lock` con las 3 referencias de `IDEA.md` §0.

## TCX-003 · Spike de datos: extraer el corredor de OSM a `public/data/cdmx-osm.json`

- **Type:** spike
- **Priority:** P0
- **Estimate:** 45 min
- **Rubric / Spec:** C1 · `IDEA.md` §6
- **Depends on:** None
- **Uses contract:** TCX-001
- **Paths:** web/scripts/, web/public/data/
- **Freeze-Allowed:** no
- **Acceptance:**
  - `node web/scripts/fetch-osm.mjs` consulta Overpass una sola vez (bbox Centro Histórico → Chapultepec) y escribe `web/public/data/cdmx-osm.json` con la forma de `OsmData`, en metros locales y con origen en el Zócalo.
  - Alturas: `height`, si no `building:levels` × 3.2 m, si no un valor por tipo de edificio. Incluye parques (Alameda, Reforma, Chapultepec) y calles con `name`.
  - El JSON queda commiteado y pesa ≤ 15 MB: la app nunca vuelve a llamar a la red.
  - Sin dependencias de npm: Node 18+ y `node:test`.
- **Tests:** uses_height_then_levels_then_kind_fallback, projects_lonlat_to_local_meters_from_zocalo, drops_ways_outside_corridor_bbox, keeps_named_roads_reforma_and_juarez
- **Verify:** `node --test web/scripts/ && test -s web/public/data/cdmx-osm.json`
- **Next step:** escribir la consulta Overpass en `web/scripts/fetch-osm.mjs`.

## TCX-004 · Ciudad base: edificios OSM fusionados con luz de atardecer y sombras suaves

- **Type:** feature
- **Priority:** P0
- **Estimate:** 60 min
- **Rubric / Spec:** C1 · `IDEA.md` §4 paso 1
- **Depends on:** TCX-001
- **Uses contract:** TCX-002, TCX-003
- **Paths:** web/src/scene/renderer.ts, web/src/scene/city.ts, web/src/scene/city.test.ts
- **Reads:** web/src/contracts/, web/src/core/events.ts, web/src/theme/palette.ts, web/public/data/cdmx-osm.json
- **Freeze-Allowed:** no
- **Acceptance:**
  - Todos los edificios en un solo `BufferGeometry` con color por vértice (crema, terracota, piedra, gris suave).
  - `ACESFilmicToneMapping`, sol bajo de atardecer y `PCFSoftShadowMap`; la isla queda recortada con un borde limpio sobre `#000000`.
  - La isla gira lentamente en reposo (paso 1).
  - Usa el fixture si falta `cdmx-osm.json`; con el JSON real, ≥ 55 fps a 1280×720 en la RTX 4050.
- **Tests:** merges_all_buildings_into_one_geometry, assigns_warm_palette_vertex_colors, extrudes_buildings_to_contract_height, falls_back_to_fixture_when_osm_json_missing
- **Verify:** `npm --prefix web test -- --run src/scene/city.test.ts && npm --prefix web run build`
- **Next step:** `buildCityGeometry(data: OsmData)` en `web/src/scene/city.ts`.

## TCX-005 · Parques, árboles instanciados y tráfico animado en Reforma y Juárez

- **Type:** feature
- **Priority:** P0
- **Estimate:** 45 min
- **Rubric / Spec:** C1 · `IDEA.md` §4 paso 1
- **Depends on:** TCX-001
- **Uses contract:** TCX-003
- **Paths:** web/src/scene/vegetation.ts, web/src/scene/traffic.ts, web/src/scene/vegetation.test.ts, web/src/scene/traffic.test.ts
- **Reads:** web/src/contracts/, web/src/theme/palette.ts
- **Freeze-Allowed:** no
- **Acceptance:**
  - Parques verdes y miles de árboles low-poly en un `InstancedMesh` (Alameda, Reforma, Chapultepec).
  - Puntitos de tráfico que recorren en bucle las polilíneas de Reforma y Juárez.
- **Tests:** places_trees_only_inside_park_polygons, uses_a_single_instanced_mesh_for_trees, traffic_particles_loop_along_named_road, traffic_skips_when_road_is_missing
- **Verify:** `npm --prefix web test -- --run src/scene/vegetation.test.ts src/scene/traffic.test.ts`
- **Next step:** `scatterTrees(parks, density)` en `web/src/scene/vegetation.ts`.

## TCX-006 · Postproceso de maqueta: AO, bloom, tilt-shift y brillo en vivo

- **Type:** feature
- **Priority:** P0
- **Estimate:** 45 min
- **Rubric / Spec:** C1, C3 · `IDEA.md` §5
- **Depends on:** TCX-001
- **Paths:** web/src/scene/postfx.ts, web/src/scene/tiltshift.ts, web/src/scene/postfx.test.ts
- **Reads:** web/src/core/events.ts, web/src/scene/renderer.ts
- **Freeze-Allowed:** no
- **Acceptance:**
  - `EffectComposer` con N8AO, bloom sutil y un shader de tilt-shift (desenfoque arriba y abajo).
  - El evento `brightness` (±) ajusta la exposición y el bloom en vivo, con límites.
  - Los parámetros por modo (atardecer/neón) se exponen con `setPreset(name)`.
- **Tests:** brightness_step_raises_exposure_and_bloom, brightness_is_clamped_to_safe_range, set_preset_switches_bloom_strength, tiltshift_blurs_edges_not_center
- **Verify:** `npm --prefix web test -- --run src/scene/postfx.test.ts`
- **Next step:** `createComposer(renderer, scene, camera)` en `web/src/scene/postfx.ts`.

## TCX-007 · 8 hitos: modelos procedurales, carga de `.glb` con material clay y anillo de resalte

- **Type:** feature
- **Priority:** P0
- **Estimate:** 60 min
- **Rubric / Spec:** C1, C5 · `IDEA.md` §3, §4 paso 2
- **Depends on:** TCX-001
- **Paths:** web/src/scene/landmarks/, web/public/models/landmarks/
- **Reads:** web/src/data/landmarks.ts, web/src/contracts/, web/src/core/events.ts
- **Freeze-Allowed:** no
- **Acceptance:**
  - Cada hito tiene un modelo procedural cuidado en su coordenada real (Templo Mayor, Catedral, Bellas Artes, Torre Latino, Revolución, Ángel, Castillo, La Utopía).
  - Si existe `public/models/landmarks/<id>.glb`, se carga y su material se reemplaza por el clay mate de la maqueta; si falla, se queda el procedural.
  - Al recibir `hand-detected` o `focus`, se ilumina el anillo del hito más cercano o del enfocado.
- **Tests:** places_each_landmark_at_its_projected_coordinate, loads_glb_and_overrides_material_with_clay, falls_back_to_procedural_when_glb_missing, lights_ring_of_nearest_landmark_on_hand_detected
- **Verify:** `npm --prefix web test -- --run src/scene/landmarks/`
- **Next step:** `buildProcedural(id)` en `web/src/scene/landmarks/procedural.ts`.

## TCX-008 · Navegación por imán entre hitos y tour automático en reposo

- **Type:** feature
- **Priority:** P0
- **Estimate:** 60 min
- **Rubric / Spec:** C2, C3 · `IDEA.md` §4 pasos 1, 3, 4
- **Depends on:** TCX-001
- **Paths:** web/src/nav/
- **Reads:** web/src/data/landmarks.ts, web/src/core/events.ts, web/src/contracts/
- **Freeze-Allowed:** no
- **Acceptance:**
  - `swipe` next/prev hace un vuelo suave de cámara que se engancha al hito siguiente o anterior (circular). Nunca hay cursor libre.
  - `hold-open` hace zoom al hito actual y emite `focus`; al volver a hacer swipe se emite `unfocus`.
  - Tras > 10 s sin `hand-detected` arranca un tour suave en bucle; `demo-toggle` lo enciende o apaga.
- **Tests:** snaps_to_next_landmark_on_swipe_next, wraps_from_last_to_first_landmark, hold_open_zooms_and_emits_focus, starts_demo_tour_after_10s_without_hands, hand_detected_stops_demo_tour
- **Verify:** `npm --prefix web test -- --run src/nav/`
- **Next step:** máquina de estados `idle | tour | snapped | focused` en `web/src/nav/rig.ts`.

## TCX-009 · Gestos con MediaPipe Hands offline: presencia, swipe y mano abierta 1 s

- **Type:** feature
- **Priority:** P0
- **Estimate:** 60 min
- **Rubric / Spec:** C2 · `IDEA.md` §4 pasos 2–4, §7
- **Depends on:** TCX-001
- **Paths:** web/src/input/hands.ts, web/src/input/gestures.ts, web/src/input/gestures.test.ts, web/src/input/fake-hands.ts, web/public/models/hand_landmarker.task, web/public/models/wasm/
- **Reads:** web/src/core/events.ts, web/src/contracts/
- **Freeze-Allowed:** no
- **Acceptance:**
  - El modelo `hand_landmarker.task` y el WASM de `@mediapipe/tasks-vision` quedan en `web/public/models/`; corre sin red (probado en modo avión).
  - Una máquina de estados pura (`gestures.ts`) convierte landmarks en `hand-detected`, `hand-lost`, `swipe` (con histéresis y enfriamiento) y `hold-open` (palma abierta ≥ 1 s).
  - `hands.ts` usa la webcam con la interfaz `HandSource`; los tests usan `FakeHands`.
  - Sin cámara o sin permiso: avisa por consola y la app sigue funcionando con teclado.
  - Por qué es una sola tarea: dos de los `Paths` son assets binarios del modelo (`.task` y `wasm/`), no código.
- **Tests:** emits_hand_detected_on_first_frame_with_hand, detects_swipe_right_with_hysteresis, ignores_jitter_below_threshold, emits_hold_open_after_one_second_open_palm, emits_hand_lost_after_frames_without_hand
- **Verify:** `npm --prefix web test -- --run src/input/gestures.test.ts && test -s web/public/models/hand_landmarker.task`
- **Next step:** escribir `FakeHands` y el primer test en `web/src/input/gestures.test.ts`.

## TCX-010 · Teclado de operación: Plan B, espejo, brillo y modo

- **Type:** feature
- **Priority:** P0
- **Estimate:** 30 min
- **Rubric / Spec:** C3 · `IDEA.md` §9
- **Depends on:** TCX-001
- **Paths:** web/src/input/keyboard.ts, web/src/input/keyboard.test.ts, web/src/core/operator.ts
- **Reads:** web/src/core/events.ts
- **Freeze-Allowed:** no
- **Acceptance:**
  - `←`/`→` emiten `swipe`, `Enter` emite `hold-open`, `Espacio` emite `demo-toggle`, `M` emite `theme-toggle` y `+`/`-` emiten `brightness`.
  - `F` aplica `scaleX(-1)` al canvas y al HUD (espejo para proyectar detrás de tul).
  - No aparece ningún menú en pantalla.
- **Tests:** arrow_right_emits_swipe_next, enter_emits_hold_open, f_toggles_mirror_on_root, m_emits_theme_toggle, plus_and_minus_emit_brightness_steps
- **Verify:** `npm --prefix web test -- --run src/input/keyboard.test.ts`
- **Next step:** mapa de teclas en `web/src/input/keyboard.ts`.

## TCX-011 · Ficha histórica anclada en la franja superior

- **Type:** feature
- **Priority:** P0
- **Estimate:** 45 min
- **Rubric / Spec:** C4, C5 · `IDEA.md` §4 paso 4
- **Depends on:** TCX-001
- **Uses contract:** TCX-002
- **Paths:** web/src/hud/
- **Reads:** web/src/lib/ui/, web/src/index.css, web/src/data/landmarks.ts, web/src/core/events.ts
- **Freeze-Allowed:** no
- **Acceptance:**
  - Recipe: detail · Hero: ficha histórica (titular, año, ≤ 2 líneas cortas, fondo oscuro sólido, legible a 3 m).
  - Con `focus` aparece la ficha anclada en la franja superior (nunca al centro); con `unfocus` desaparece con una transición suave.
  - Atribución "© OpenStreetMap contributors" discreta en una esquina.
  - Sin scroll a 1280×720.
- **Tests:** shows_card_on_focus_with_title_and_years, card_is_anchored_in_top_band, truncates_blurb_to_two_lines, hides_card_on_unfocus
- **Verify:** `npm --prefix web test -- --run src/hud/ && npm --prefix web run build`
- **Next step:** `mountCard(root, bus)` en `web/src/hud/card.ts`, a partir de `web/src/lib/ui/`.

## TCX-012 · Modo Noche Neón en vivo con la tecla `M`

- **Type:** feature
- **Priority:** P1
- **Estimate:** 45 min
- **Rubric / Spec:** C1 · `IDEA.md` §4 paso 5
- **Depends on:** TCX-004, TCX-006
- **Paths:** web/src/scene/theme.ts, web/src/scene/theme.test.ts, web/src/scene/neon/
- **Reads:** web/src/scene/city.ts, web/src/scene/postfx.ts, web/src/theme/palette.ts, web/src/core/events.ts
- **Freeze-Allowed:** no
- **Acceptance:**
  - `theme-toggle` cambia en vivo entre Atardecer Maqueta y Noche Neón: edificios oscuros con ventanas encendidas, avenidas luminosas, luz de noche y preset de bloom neón.
  - Todo sobre la misma ciudad, sin recargar y sin bajar de 55 fps.
- **Tests:** toggles_between_sunset_and_neon, neon_darkens_buildings_and_enables_window_emissive, applies_matching_postfx_preset
- **Verify:** `npm --prefix web test -- --run src/scene/theme.test.ts`
- **Next step:** `applyTheme(name, ctx)` en `web/src/scene/theme.ts`.

## TCX-013 · Puente WebSocket local para Kinect (mismos eventos de gesto)

- **Type:** feature
- **Priority:** P2
- **Estimate:** 30 min
- **Rubric / Spec:** C2 · `IDEA.md` §7
- **Depends on:** TCX-001
- **Paths:** web/src/input/ws-bridge.ts, web/src/input/ws-bridge.test.ts
- **Reads:** web/src/core/events.ts, web/src/contracts/
- **Freeze-Allowed:** no
- **Acceptance:**
  - Si `?ws=ws://localhost:PORT` está en la URL, los mensajes JSON `AppEvent` entran al mismo bus; sin el parámetro no abre nada.
  - Si se cae la conexión, reintenta con backoff y nunca bloquea el render.
- **Tests:** forwards_valid_events_to_bus, drops_malformed_messages, does_not_connect_without_ws_param
- **Verify:** `npm --prefix web test -- --run src/input/ws-bridge.test.ts`
- **Next step:** `connectBridge(url, bus)` en `web/src/input/ws-bridge.ts`.

## TCX-014 · Demo, ensayo offline y video Plan B

- **Type:** demo
- **Priority:** P0
- **Estimate:** 60 min
- **Rubric / Spec:** C3 · `IDEA.md` §4, `.uak/PROJECT.md` §Plan B
- **Depends on:** TCX-004, TCX-005, TCX-006, TCX-007, TCX-008, TCX-009, TCX-010, TCX-011
- **Paths:** docs/RUNBOOK.md, demo/
- **Freeze-Allowed:** yes
- **Acceptance:**
  - `docs/RUNBOOK.md`: montaje en la laptop Windows/Linux (build, servir `web/dist/`, Chrome en pantalla completa sin barras, permiso de cámara, posición de la webcam), las teclas de operación y el checklist del ensayo.
  - El flujo de 5 pasos se ensaya completo en modo avión en ≤ 2 min, con el wow en ≤ 20 s y ≥ 55 fps.
  - `demo/plan-b.mp4` graba el flujo completo (v1 a T−50%, final a T−2 h).
- **Test-First: no** (ensayo y grabación)
- **Verify:** `test -s docs/RUNBOOK.md && test -s demo/plan-b.mp4 && npm --prefix web run build`
- **Next step:** escribir `docs/RUNBOOK.md` y luego grabar la v1 con OBS.
