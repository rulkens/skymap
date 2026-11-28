import retinaFragmentCode from '../../../../../services/gpu/shaders/eye/retinaFragment.wesl?static';
import type { EyeSubLayerContext } from '../../@types/subLayers/EyeSubLayerContext';
import type { EyeSubLayerDraw } from '../../@types/subLayers/EyeSubLayerDraw';
import {
  EYE_RETINA_PATCH_RADIUS_MM,
  EYE_RETINA_PATCH_RIM_TUCK_MM,
} from '../../data/retinaOct/eyeRetinaPatchDisc.constants';
import { drawEyeMesh } from '../../utils/drawEyeMesh';
import { mergeMeshParts } from '../../utils/mergeMeshParts';
import { createRetinaPsiOfArc } from '../../utils/retinaOct/createRetinaPsiOfArc';
import { retinaMapConstants } from '../../utils/retinaMapConstants';

/** The retina, the bowl a cut opens to view, in its measured material (shaders/eye/retinaFragment.wesl),
 * both faces drawn; the decode constants arrive with the maps as pipeline overrides. While the OCT
 * patch draws, a second pipeline leaves it its disc. */
export function createRetinaDraw({
  geometry,
  retinaMaterial: material,
  pipeline,
  uploadMesh,
}: EyeSubLayerContext): EyeSubLayerDraw {
  const surfaces = geometry.surfaces.retina;
  if (surfaces.length === 0) return { draw() {}, meshes: [], twoSided: true, destroy() {} };
  const constants = {
    ...retinaMapConstants(material, geometry.surfaces),
    NORMAL_SCALE: material.normalScale,
  };
  const holeArcMm = EYE_RETINA_PATCH_RADIUS_MM - EYE_RETINA_PATCH_RIM_TUCK_MM;
  const whole = pipeline('eye-retina', retinaFragmentCode, constants, 'none');
  const holed = pipeline(
    'eye-retina-holed',
    retinaFragmentCode,
    {
      ...constants,
      PATCH_HOLE: 1,
      PATCH_HOLE_PSI_RAD: createRetinaPsiOfArc(holeArcMm)(holeArcMm),
    },
    'none',
  );
  const mesh = uploadMesh('eye-retina', mergeMeshParts(surfaces));
  return {
    draw(pass, { subLayers }) {
      drawEyeMesh(pass, subLayers.retinaLayers ? holed : whole, mesh);
    },
    meshes: [mesh],
    twoSided: true,
    destroy() {
      for (const buffer of mesh.buffers) buffer.destroy();
    },
  };
}
