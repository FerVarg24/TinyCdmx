import { AdditiveBlending, CylinderGeometry, DoubleSide, Mesh, MeshBasicMaterial } from 'three';
import { ATARDECER, NEON } from '../../theme/palette';

const BEAM_HEIGHT = 900;
const BEAM_RADIUS = 14;

/** Haz vertical sutil sobre el hito enfocado; oculto hasta que `focus` lo enciende. */
export function buildBeam(id: string): Mesh {
  const beam = new Mesh(
    new CylinderGeometry(BEAM_RADIUS * 0.5, BEAM_RADIUS, BEAM_HEIGHT, 32, 1, true),
    new MeshBasicMaterial({ color: ATARDECER.ring, transparent: true, opacity: 0.22, side: DoubleSide,
      blending: AdditiveBlending, depthWrite: false }),
  );
  beam.name = `beam:${id}`;
  beam.position.y = BEAM_HEIGHT / 2;
  beam.renderOrder = 999;
  beam.visible = false;
  return beam;
}

/** Colorea el haz y el anillo con el tema activo. */
export function tintBeam(beam: Mesh, neon: boolean): void {
  (beam.material as MeshBasicMaterial).color.set((neon ? NEON : ATARDECER).ring);
}
