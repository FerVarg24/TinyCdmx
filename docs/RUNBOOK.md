# RUNBOOK · Tiny CDMX

Montaje y operación en vivo de la instalación. Todo corre offline: la red no se usa nunca.

## 1. Montaje en la laptop (Windows/Linux, RTX 4050)

1. Prerrequisitos (hacerlos **con red, antes del evento**): Node 20+, Chrome.
2. Build:
   ```bash
   npm --prefix web ci
   npm --prefix web run build
   ```
3. Servir `web/dist/` localmente (sin internet):
   ```bash
   npm --prefix web run preview -- --host 127.0.0.1 --port 4173
   ```
4. Chrome en pantalla completa sin barras (modo kiosco), en el proyector Epson (mínimo 1280×720):
   ```bash
   chrome --kiosk --autoplay-policy=no-user-gesture-required http://127.0.0.1:4173
   ```
   (Windows: `chrome.exe`; Linux: `google-chrome`.) Salir del kiosco: `Alt+F4`.
5. Permiso de cámara: al primer arranque, aceptar "Permitir" (queda guardado para `127.0.0.1`). Hacerlo en el ensayo, no en vivo.
6. Webcam fija: centrada bajo la proyección, a la altura del pecho, apuntando hacia donde se para el visitante (≈ 1–1.5 m). Evitar contraluz del proyector; si la imagen se ve invertida, usar `F`.
7. Fondo `#000000` fijo, 1280×720 sin scroll. Atribución "© OpenStreetMap contributors" visible discretamente.

## 2. Teclas de operación (Plan A-bis, sin cámara)

| Tecla | Acción |
|---|---|
| `←` / `→` | Swipe: hito anterior / siguiente |
| `Enter` | Mano abierta sostenida: zoom + ficha |
| `Espacio` | Alterna modo demo automático (tour tras 10 s sin manos) |
| `M` | Alterna Atardecer Maqueta ↔ Noche Neón |
| `F` | Espejo horizontal |
| `+` / `-` | Brillo ±0.1 |

Si falla cámara o MediaPipe: teclado. Si falla todo (GPU, laptop): reproducir `demo/plan-b.mp4` a pantalla completa.

## 3. Checklist del ensayo (≤ 2 min, modo avión)

- [ ] Wi-Fi apagado / modo avión activo; la app carga sin errores de red en consola.
- [ ] Paso 1: la isla gira flotando en negro; tras 10 s sin manos arranca el tour.
- [ ] Paso 2: mano frente al sensor → el anillo del hito más cercano se ilumina (**wow ≤ 20 s**).
- [ ] Paso 3: swipe izq./der. → la cámara vuela al hito siguiente/anterior.
- [ ] Paso 4: mano abierta 1 s → zoom y ficha en la franja superior, legible a 3 m.
- [ ] Paso 5: `M` cambia a Noche Neón y de vuelta.
- [ ] FPS ≥ 55 a 1280×720 (medir con el overlay/DevTools Performance).
- [ ] Probar con 3 personas distintas y luz variable; ajustar con `+`/`-`/`F`.
- [ ] Plan B: `←/→/Enter/Espacio` funcionan sin cámara; `demo/plan-b.mp4` abre y reproduce.

Resultados medidos del ensayo (fps, segundos al wow): **pendientes** — anotarlos aquí tras el ensayo humano; no se han medido.

## 4. Plan B en video

`demo/plan-b.mp4` es la v1 grabada con Playwright (Chromium headless, entrada por teclado, sin cámara real) como respaldo. Versión final con OBS sobre la laptop real: regrabar a T−2 h con el mismo flujo de 5 pasos.
