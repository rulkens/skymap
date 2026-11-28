import ciliaryFragmentCode from '../../../../../services/gpu/shaders/eye/ciliaryFragment.wesl?static';
import type { EyeSubLayerContext } from '../../@types/subLayers/EyeSubLayerContext';
import type { EyeSubLayerDraw } from '../../@types/subLayers/EyeSubLayerDraw';
import { drawEyeMesh } from '../../utils/drawEyeMesh';
import { meshBounds } from '../../utils/mesh/meshBounds';
import { mergeMeshParts } from '../../utils/mergeMeshParts';

/** The ciliary body, dark pigment with its processes folded over the front third
 * (shaders/eye/ciliaryFragment.wesl, told its front and back from the mesh); both faces drawn. */
export function createCiliaryDraw({
  geometry,
  pipeline,
  uploadMesh,
}: EyeSubLayerContext): EyeSubLayerDraw {
  const surfaces = geometry.surfaces.ciliary;
  const [min, max] = meshBounds(surfaces);
  const draws =
    surfaces.length === 0
      ? []
      : [
          {
            pipeline: pipeline(
              'eye-ciliary',
              ciliaryFragmentCode,
              { CILIARY_FRONT_Z: max[2], CILIARY_BACK_Z: min[2] },
              'none',
            ),
            mesh: uploadMesh('eye-ciliary', mergeMeshParts(surfaces)),
          },
        ];
  return {
    draw(pass) {
      for (const { pipeline, mesh } of draws) drawEyeMesh(pass, pipeline, mesh);
    },
    meshes: draws.map(({ mesh }) => mesh),
    twoSided: true,
    destroy() {
      for (const { mesh } of draws) for (const buffer of mesh.buffers) buffer.destroy();
    },
  };
}
