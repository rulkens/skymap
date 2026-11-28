import retinaFragmentCode from '../../../../../services/gpu/shaders/eye/retinaFragment.wesl?static';
import type { EyeSubLayerContext } from '../../@types/subLayers/EyeSubLayerContext';
import type { EyeSubLayerDraw } from '../../@types/subLayers/EyeSubLayerDraw';
import { drawEyeMesh } from '../../utils/drawEyeMesh';
import { mergeMeshParts } from '../../utils/mergeMeshParts';
import { oraSerrataZMm } from '../../utils/mesh/oraSerrataZMm';

/** The retina, the bowl a cut opens to view, in its measured material (shaders/eye/retinaFragment.wesl),
 * both faces drawn; the decode constants arrive with the maps as pipeline overrides. */
export function createRetinaDraw({
  geometry,
  retinaMaterial: material,
  pipeline,
  uploadMesh,
}: EyeSubLayerContext): EyeSubLayerDraw {
  const surfaces = geometry.surfaces.retina;
  const [albedoR, albedoG, albedoB] = material.albedoScale;
  const draws =
    surfaces.length === 0
      ? []
      : [
          {
            pipeline: pipeline(
              'eye-retina',
              retinaFragmentCode,
              {
                ALBEDO_SCALE_R: albedoR,
                ALBEDO_SCALE_G: albedoG,
                ALBEDO_SCALE_B: albedoB,
                DEPTH_MAX: material.dMax,
                NORMAL_SCALE: material.normalScale,
                OXY_R: material.oxy[0],
                OXY_G: material.oxy[1],
                OXY_B: material.oxy[2],
                DEOXY_R: material.deoxy[0],
                DEOXY_G: material.deoxy[1],
                DEOXY_B: material.deoxy[2],
                CENTRE_Z_MM: material.centreZMm,
                EDGE_PSI_RAD: (material.edgePsiDeg * Math.PI) / 180,
                ORA_Z_MM: oraSerrataZMm(geometry.surfaces),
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
