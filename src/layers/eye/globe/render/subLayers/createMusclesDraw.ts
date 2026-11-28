import muscleFragmentCode from '../../../../../services/gpu/shaders/eye/muscleFragment.wesl?static';
import type { EyeSubLayerContext } from '../../@types/subLayers/EyeSubLayerContext';
import type { EyeSubLayerDraw } from '../../@types/subLayers/EyeSubLayerDraw';
import { EYE_MUSCLE_BELLY_MATERIAL } from '../../data/eyeGlbNodes.constants';
import { drawEyeMesh } from '../../utils/drawEyeMesh';
import { mergeMeshParts } from '../../utils/mergeMeshParts';

/** The extraocular muscles, trochlea and annulus: two flat-coloured meshes, red bellies and pale
 * connective tissue (shaders/eye/muscleFragment.wesl's `MUSCLE_BELLY`). */
export function createMusclesDraw({
  geometry,
  pipeline,
  uploadMesh,
}: EyeSubLayerContext): EyeSubLayerDraw {
  const surfaces = geometry.surfaces.muscles;
  const draws = [true, false].flatMap((belly) => {
    const parts = surfaces.filter(
      (surface) => (surface.material === EYE_MUSCLE_BELLY_MATERIAL) === belly,
    );
    const label = belly ? 'eye-muscle-bellies' : 'eye-muscle-connective';
    return parts.length === 0
      ? []
      : [
          {
            pipeline: pipeline(label, muscleFragmentCode, { MUSCLE_BELLY: belly ? 1 : 0 }),
            mesh: uploadMesh(label, mergeMeshParts(parts)),
          },
        ];
  });
  return {
    draw(pass) {
      for (const { pipeline, mesh } of draws) drawEyeMesh(pass, pipeline, mesh);
    },
    meshes: draws.map(({ mesh }) => mesh),
    twoSided: false,
    destroy() {
      for (const { mesh } of draws) for (const buffer of mesh.buffers) buffer.destroy();
    },
  };
}
