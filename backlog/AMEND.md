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

