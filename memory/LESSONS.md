# Lessons (uak learn)

Append-only. Format: - N | epoch | agent | task | paths | text. `uak recall` and `uak next` show the ones for your paths.

- 1 | 1797086929 | fer-4 | TCX-016 | web/src/scene/renderer.ts,web/src/scene/city.ts,web/src/scene/city.test.ts,web/src/nav/ | isla circular · web/src/scene/city.ts · traffic.ts y vegetation.ts deben recortar con insideIsland()/ISLAND_RADIUS (centro ISLAND_CENTER); hoy dibujan partículas fuera de la losa
- 2 | 1797086984 | fer-4 | TCX-016 | web/src/scene/renderer.ts,web/src/scene/city.ts,web/src/scene/city.test.ts,web/src/nav/ | worktree sin node_modules · web/ · ln -s /Users/FerV/Documents/Utopias/TinyCdmx/web/node_modules web/node_modules; uak red necesita '-- COMANDO' si la tarea no tiene Verify
- 3 | 1797124910 | fer-1 | TCX-034 | web/src/main.ts,web/src/index.css,web/src/core/main.test.ts | centering canvas needs HUD anchored to canvas box, not fixed to viewport · web/src/index.css · wrap or anchor HUD to canvas
- 4 | 1797140113 | fer-3 | TCX-045 | web/src/nav/rig.ts | cámara choca al primer gesto: engage() fija userZoom=true con zoomT=0 → freeView manda distGoal=islandDist y lookGoal=0 (salto a isla completa) · web/src/nav/rig.ts engage/update freeView · inicializar zoomT/panOffset desde la vista actual y no activar freeView en drag
- 5 | 1797143541 | fer-1 | - | web/src/voice/tts.ts | Safari bloquea audio.play() fuera de un gesto del usuario: la respuesta TTS llega segundos después de V · web/src/voice/tts.ts · desbloquear AudioContext en la primera interacción y reproducir con él
