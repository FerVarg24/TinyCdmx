/** Canal local gestos → cámara (el contrato de eventos no lleva deltas continuos). */
export interface NavControl {
  /** Puño agarrado: giro de la isla (rad) e inclinación de cámara (rad). */
  drag(dyaw: number, dtilt: number): void;
  /** Suelta el puño: la isla sigue girando con inercia. */
  release(): void;
  /** Desplazamiento de la vista en metros (x este, z sur). */
  pan(dx: number, dz: number): void;
  /** Cambio de zoom normalizado (+ acerca). */
  zoom(delta: number): void;
}

let sink: NavControl | null = null;

export function setNavControl(next: NavControl | null): void {
  sink = next;
}

/** Fachada estable: no hace nada hasta que el rig se registra. */
export const navControl: NavControl = {
  drag: (a, b) => sink?.drag(a, b),
  release: () => sink?.release(),
  pan: (a, b) => sink?.pan(a, b),
  zoom: (a) => sink?.zoom(a),
};
