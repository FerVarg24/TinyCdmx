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
