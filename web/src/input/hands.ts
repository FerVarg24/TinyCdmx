import type { AppContext } from '../contracts';
import { navControl } from '../nav/control';
import { createGestureMachine } from './gestures';

export type HandFrame = Array<{ x: number; y: number; z: number }> | null;

/** Fuente de landmarks de mano: la webcam en producción, `FakeHands` en tests. */
export interface HandSource {
  start(): Promise<void>;
  stop(): void;
  onFrame(cb: (frame: HandFrame, t: number, second?: HandFrame) => void): void;
}

const MODEL_URL = '/models/hand_landmarker.task';
const WASM_URL = '/models/wasm';
const MIN_CONFIDENCE = 0.6;

/** Webcam + MediaPipe HandLandmarker, todo desde /models (sin red). */
export function createWebcamHands(): HandSource {
  let listener: ((frame: HandFrame, t: number, second?: HandFrame) => void) | null = null;
  let stream: MediaStream | null = null;
  let raf = 0;
  let running = false;

  return {
    async start() {
      const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision');
      stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 } });
      const video = document.createElement('video');
      video.srcObject = stream;
      video.muted = true;
      video.playsInline = true;
      await video.play();
      const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
      const landmarker = await HandLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: MODEL_URL },
        runningMode: 'VIDEO',
        numHands: 2,
      });
      running = true;
      const loop = () => {
        if (!running) return;
        if (video.readyState >= 2) {
          const t = performance.now();
          const res = landmarker.detectForVideo(video, t);
          // Baja confianza = falso positivo (cara, fondo): se descarta antes de los gestos.
          const sure = (i: number): HandFrame =>
            (res.handedness?.[i]?.[0]?.score ?? 1) >= MIN_CONFIDENCE ? (res.landmarks[i] ?? null) : null;
          const a = sure(0), b = sure(1);
          listener?.(a ?? b, t, a ? b : null);
        }
        raf = requestAnimationFrame(loop);
      };
      loop();
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((tr) => tr.stop());
    },
    onFrame(cb) {
      listener = cb;
    },
  };
}

export function init(ctx: AppContext, source: HandSource = createWebcamHands()): void {
  const machine = createGestureMachine((e) => ctx.bus.emit(e), { engage: true }, navControl);
  source.onFrame((frame, t, second) => machine.update(frame, t, second));
  source.start().catch((err) => {
    console.warn('[hands] sin cámara o sin permiso; la app sigue con teclado:', err);
  });
}
