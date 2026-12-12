# PROJECT · Tiny CDMX (sprint mode)

> Filled in by `/uak-setup` with the human at minute 0. uak reads the flat fields of the last block from
> the remote `main`, so a stale worktree can never change permissions.

## Event
| Field | Value |
|---|---|
| Event / challenge | Inauguración de la Utopía (CDMX) · instalación interactiva proyectada · evento propio, sin URL oficial |
| Start | 2026-12-12 01:15 America/Mexico_City |
| Official deadline | 2026-12-13 08:00 America/Mexico_City · platforms: laptop de la instalación (build local offline) + repo `github.com/FerVarg24/TinyCdmx` |
| Freeze | 2026-12-13 03:23 America/Mexico_City (`uak clock … --write` → `Freeze-Epoch: 1797153795`) |
| Schedule | design lock Sáb 02:15 · first claim by Sáb 03:15 · walking skeleton Sáb 03:15 · plan-B video Sáb 16:37 · freeze Dom 03:23 |
| Clean rehearsal / plan B | 2026-12-13 06:00 America/Mexico_City |
| Internal submission | 2026-12-13 07:00 America/Mexico_City (build final copiado a la laptop del proyector) |
| Humans | FerV: todo (dev, montaje, operación en vivo) · submission owner: FerV (starts at T−8 h) |
| Agents | Claude: fer-3, fer-4 (implementan) · Cursor: fer-5, fer-6 (implementan) · fer-1, fer-2: solo revisores |
| Machines | Mac de desarrollo · laptop de la instalación Windows/Linux con NVIDIA RTX 4050 + webcam fija + proyector Epson 3LCD (1280×720 mín.) · ports already taken: ninguno conocido (Vite usa 5173) |

## Official rubric (weights sum to 100)
Sin jurado: rúbrica interna de la instalación.

| ID | Criterion | Weight | Evidence in the demo |
|---|---|---:|---|
| C1 | Calidad visual nivel maqueta (Tiny Kathmandu): OSM denso, sombras suaves, AO, bloom, tilt-shift | 35 | Paso 1 (reposo) y paso 5 (Noche Neón) |
| C2 | Interacción con gestos robusta (snap a hitos, sin cursor libre) | 25 | Pasos 2–4 |
| C3 | Fiabilidad en vivo: 100% offline, Plan B con teclado, modo demo automático | 20 | Teclas `←/→/Enter/Espacio`, tour tras 10 s sin manos |
| C4 | Legibilidad en proyector: ficha en franja superior, legible a 3 m, fondo `#000000`, 1280×720 sin scroll | 15 | Paso 4 |
| C5 | Contenido histórico correcto de los 8 hitos | 5 | Fichas de los hitos |

## Event rules
| Topic | Confirmed rule | Source |
|---|---|---|
| AI use / prior code | Sin restricciones (evento propio) | FerV (organizador) |
| Data and licenses | Datos de OpenStreetMap bajo ODbL: atribución "© OpenStreetMap contributors" visible discretamente en pantalla; modelos `.glb` solo con licencia que permita uso | https://www.openstreetmap.org/copyright |
| Pitch and video limits | Sin pitch ni slides. Demo en vivo ≤ 3 min (flujo de 5 pasos ≤ 2 min, wow ≤ 20 s) | FerV |
| Repository requirements and disqualification rules | 100% local y offline; sin landing de marketing, sin cuentas ni backend en la nube; sin scroll a 1280×720 | FerV |
| Sponsor requirements, if required by the official rules | none | — |

## Plan B
- A video of the whole flow at `demo/plan-b.mp4` (v1 at T−50%, final at T−2 h). Use it if the webcam, MediaPipe, the GPU or the laptop fail; teclado (`←/→/Enter/Espacio`) is plan A-bis before the video.

## Executable config
A human sets `yes`. A missing field means `no`.

```text
Mode: sprint
Backlog-Proposed-Epoch: 0
Backlog-Approved: yes
Autonomy: yes
Auto-Merge: yes
Review-Mode: claims
Plan-Channel: claims
Freeze-Epoch: 1797153795
Lease-Seconds: 2700
Review-Lease-Seconds: 14400
Events-Per-Session: 100
Checkpoint-Percent: 60
Merge-Lease-Seconds: 1800
Merge-Wait-Seconds: 180
Merge-Adopt-Seconds: 300
Max-Parallel-Subagents: 4
Opus-Subagents-Per-Session: 2
Pace: auto
Subagent-Hard-Cap: 6
Strong-Hard-Cap: 3
Subagents-Per-Session: 40
Subagents-Per-Machine: 8
Subagent-Burst-Per-Minute: 6
Max-Worktree-Agents: 6
Blackbox: on
Live-URL: -
Additive-Paths: -
Test-First: yes
UI-Paths: web/src/hud/card.ts, web/src/hud/card.css, web/src/lib/ui/
UI-Widths: 1280
```
Start-Epoch: 1797059700
Deadline-Epoch: 1797170400
