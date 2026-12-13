# Amended tasks (uak plan --amend)

Append-only; the last section of an ID replaces its section in the backlog. Why: Paths can grow before review.

## TCX-001 · Esqueleto Vite + contrato: pantalla negra 1280×720 con los módulos cableados

- **Type:** setup
- **Priority:** P0
- **Estimate:** 60 min
- **Rubric / Spec:** C3 · `IDEA.md` §5, §6
- **Depends on:** None
- **Paths:** web/package.json, web/package-lock.json, web/vite.config.ts, web/tsconfig.json, web/index.html, web/src/main.ts, web/src/core/, web/src/contracts/, web/src/data/landmarks.ts, web/src/fixtures/, web/src/scene/renderer.ts, web/src/scene/city.ts, web/src/scene/vegetation.ts, web/src/scene/traffic.ts, web/src/scene/postfx.ts, web/src/scene/theme.ts, web/src/scene/landmarks/index.ts, web/src/nav/index.ts, web/src/input/hands.ts, web/src/input/keyboard.ts, web/src/hud/index.ts, .github/workflows/, .uak/bin/smoke-project, .uak/bin/.smoke-project.provenance
- **Freeze-Allowed:** no
- **Acceptance:** `npm --prefix web run dev` abre una página 1280×720 sin scroll, fondo `#000000`, sin errores en consola., Todas las dependencias previsibles quedan en `web/package.json` de una vez: `three`, `@types/three`, `postprocessing`, `n8ao`, `@mediapipe/tasks-vision`, `vite`, `typescript`, `vitest`, `jsdom`., Contrato en `web/src/contracts/`: tipos `Landmark`, `OsmData` (edificios, parques, calles), `AppEvent` (`hand-detected`, `hand-lost`, `swipe`, `hold-open`, `focus`, `unfocus`, `theme-toggle`, `mirror-toggle`, `brightness`, `demo-toggle`) y `FeatureModule { init(ctx) }` con `ctx = { scene, camera, renderer, bus, data, config }`., Bus de eventos tipado en `web/src/core/events.ts` y `web/src/data/landmarks.ts` con los 8 hitos (id, nombre, años, lat/lon reales, texto ≤ 2 líneas)., Fixture `web/src/fixtures/osm-mini.json` (≈ 30 edificios, 1 parque, Reforma y Juárez) que cumple `OsmData`., Cada módulo de feature de `Paths` existe como stub que exporta `init(ctx)` sin hacer nada, y `main.ts` los llama en orden., Por qué es una sola tarea con tantos `Paths`: casi todos son stubs vacíos de una línea que existen para que `main.ts` quede cableado una sola vez; así, en la ola 2, nueve tareas trabajan en paralelo sin tocar `main.ts` ni un archivo compartido., Product smoke para el merge gate: `bash .uak/bin/uak init-smoke --command "bash .uak/bin/lib/smoke-init.sh boot --path / -- 'npm --prefix web run dev -- --port \$PORT --strictPort'"` deja `.uak/bin/smoke-project` y su `.smoke-project.provenance` en la rama., CI de GitHub corre `npm --prefix web ci && npm --prefix web test -- --run && npm --prefix web run build`.
- **Tests:** landmarks_has_eight_entries_with_coordinates_inside_cdmx, bus_delivers_typed_events_to_subscribers, osm_fixture_matches_contract, main_initializes_every_feature_module_once
- **Verify:** `npm --prefix web ci && npm --prefix web test -- --run && npm --prefix web run build`
- **Next step:** `npm create vite@latest web -- --template vanilla-ts`, luego escribir `web/src/contracts/index.ts`.

## TCX-031 · Rellenar Polanco, Chapultepec y orillas con edificios procedurales a lo largo de calles reales

- **Type:** feature
- **Priority:** P0
- **Estimate:** 2 h
- **Rubric / Spec:** C1 · `IDEA.md` §0
- **Depends on:** None
- **Paths:** web/src/scene/infill.ts, web/src/scene/infill.test.ts, web/src/scene/city.ts
- **Reads:** web/src/scene/city.ts, web/public/data/cdmx-osm.json, web/src/contracts/index.ts
- **Freeze-Allowed:** no
- **Acceptance:** Diagnóstico ya hecho: OSM no tiene huellas de edificios en Polanco/Anzures, Chapultepec y orillas (≈100 edificios/km² contra ≈1,500 en el centro), pero las calles sí están en todo el disco., `infill.ts` divide el disco en celdas de ~250 m y, donde haya pocos edificios OSM, genera edificios rectangulares a ambos lados de las calles reales (alineados al segmento, retirados del eje según el ancho de la vía), sin invadir parques, agua, calles ni edificios OSM existentes., Determinista (semilla fija): la misma entrada da la misma ciudad., Alturas por zona con paleta y gordura iguales a los OSM: Polanco/Anzures y Reforma más altos (6–20 niveles), colonias residenciales bajas (2–5), y casi nada dentro de Chapultepec salvo lo que OSM ya trae., Los edificios generados se fusionan en el mismo mesh de edificios (chunks si se pasa el límite de vértices), reciben tinacos dentro de `MAX_ROOFTOPS` y usan el mismo material (shader de fachadas y Neón incluidos)., Resultado: más del 85 % del área urbana del disco con densidad visible; reportar cuántos edificios OSM y cuántos generados quedaron, y FPS medido o el riesgo., No se rompen MediaPipe, teclado (`M`, `F`, `+`/`-`, flechas), ficha superior ni modos; fondo `#000000`.
- **Tests:** infill_fills_sparse_cells_along_roads, infill_never_overlaps_parks_water_or_osm_buildings, infill_is_deterministic, infill_respects_zone_heights
- **Verify:** `cd web && npx tsc --noEmit && npx vitest run && npm run build`
- **Next step:** crear `web/src/scene/infill.ts` con `infillBuildings(data)` y sus tests; llamarlo desde `buildCityGeometry`.

## TCX-035 · Modo Holograma: tercer modo con M, el de arranque, pensado para pepper's ghost sobre tul

- **Type:** feature
- **Priority:** P0
- **Estimate:** 3 h
- **Rubric / Spec:** C1, C4 · `IDEA.md` §0
- **Depends on:** TCX-034
- **Paths:** web/src/theme/palette.ts, web/src/scene/theme.ts, web/src/scene/theme.test.ts, web/src/scene/holo.ts, web/src/scene/holo.test.ts, web/src/scene/postfx.ts, web/src/scene/postfx.test.ts, web/src/index.css
- **Reads:** web/src/scene/city.ts, web/src/scene/neon/, web/src/scene/vegetation.ts, web/src/scene/traffic.ts, web/src/scene/landmarks/
- **Freeze-Allowed:** no
- **Acceptance:** Contexto: se proyecta sobre tul (pepper's ghost); el negro es transparente y solo se ve lo que emite luz. Objetivo: que parezca una mesa holográfica o un holograma de ciencia ficción, con lenguaje visual propio (no copia de ninguna película)., `M` rota Atardecer → Neón → Holograma → Atardecer, y la app arranca en Holograma., Holograma: escena casi monocroma cian/azul eléctrico con acentos blancos; edificios translúcidos con borde fresnel brillante y aristas luminosas; scanlines horizontales sutiles que suben lento; leve parpadeo/interferencia ocasional (sin marear, respeta reduced motion)., Base de mesa holográfica: el disco con anillo emisivo en el canto, retícula radial tenue en el suelo y un haz/cono de luz suave desde abajo; partículas finas flotando., Calles como líneas de luz, parques en malla de puntos o verde-cian tenue, agua como superficie de líneas; hitos con más brillo para que destaquen., Ficha superior con tokens `data-theme='holo'` en `index.css` (cian sobre negro, legible a 3 m)., No edites `city.ts` (es de TCX-031): aplica el look al material de edificios desde `holo.ts`/`theme.ts` recorriendo la escena y encadenando `onBeforeCompile`. Fondo `#000000` puro; bloom ajustado para que el brillo no lave el tul; 60 FPS sin costo extra notable (todo en shaders y materiales, sin geometría pesada nueva)., Atardecer y Neón siguen idénticos., No se rompen MediaPipe, teclado, ficha ni espejo.
- **Tests:** m_cycles_atardecer_neon_holo, app_starts_in_holo, holo_keeps_pure_black_background, holo_building_material_has_fresnel_and_scanlines, reduced_motion_disables_flicker
- **Verify:** `cd web && npx tsc --noEmit && npx vitest run && npm run build`
- **Next step:** agregar `holo` a `ThemeName`/`PALETTES` y el ciclo de 3 en `web/src/scene/theme.ts`, con tests; luego `web/src/scene/holo.ts` con materiales y base.
