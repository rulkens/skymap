import retinaFragmentCode from '../../../../../services/gpu/shaders/eye/retinaFragment.wesl?static';
import type { EyeSubLayerContext } from '../../@types/subLayers/EyeSubLayerContext';
import type { EyeSubLayerDraw } from '../../@types/subLayers/EyeSubLayerDraw';
import { drawEyeMesh } from '../../utils/drawEyeMesh';
import { mergeMeshParts } from '../../utils/mergeMeshParts';
import { retinaMapConstants } from '../../utils/retinaMapConstants';

/** The retina, the bowl a cut opens to view, in its measured material (shaders/eye/retinaFragment.wesl),
 * both faces drawn; the decode constants arrive with the maps as pipeline overrides. */
export function createRetinaDraw({
  geometry,
  retinaMaterial: material,
  pipeline,
  uploadMesh,
}: EyeSubLayerContext): EyeSubLayerDraw {
  const surfaces = geometry.surfaces.retina;
  const draws =
    surfaces.length === 0
      ? []
      : [
          {
            pipeline: pipeline(
              'eye-retina',
              retinaFragmentCode,
              {
                ...retinaMapConstants(material, geometry.surfaces),
                NORMAL_SCALE: material.normalScale,
              },
              'none',
            ),
            mesh: uploadMesh('eye-retina', mergeMeshParts(surfaces)),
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
