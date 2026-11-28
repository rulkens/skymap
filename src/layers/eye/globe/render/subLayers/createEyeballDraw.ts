import corneaFragmentCode from '../../../../../services/gpu/shaders/eye/corneaFragment.wesl?static';
import nerveCutFragmentCode from '../../../../../services/gpu/shaders/eye/nerveCutFragment.wesl?static';
import nerveSheathFragmentCode from '../../../../../services/gpu/shaders/eye/nerveSheathFragment.wesl?static';
import scleraFragmentCode from '../../../../../services/gpu/shaders/eye/scleraFragment.wesl?static';
import vertexOccludedCode from '../../../../../services/gpu/shaders/eye/vertexOccluded.wesl?static';
import type { EyeSubLayerContext } from '../../@types/subLayers/EyeSubLayerContext';
import type { EyeSubLayerDraw } from '../../@types/subLayers/EyeSubLayerDraw';
import { EYE_SHELL_MATERIALS } from '../../data/eyeGlbNodes.constants';
import { drawEyeMesh } from '../../utils/drawEyeMesh';
import { surfaceOcclusion } from '../../utils/mesh/surfaceOcclusion';
import { mergeMeshParts } from '../../utils/mergeMeshParts';
import { nerveEndConstants } from '../../utils/mesh/nerveEndConstants';
import { nerveSheathChartConstants } from '../../utils/nerveSheathChartConstants';
import { uploadVertexBuffer } from '../../utils/mesh/uploadVertexBuffer';

// Where an occluded pipeline takes its occlusion buffer (`EyePipelineVariant.occluded`).
const OCCLUSION_SLOT = 2;

/** The globe from outside: sclera, the optic nerve's sheath and cut end (their own tissue, the
 * sheath turning into the sclera at its foot), each dimmed by its baked occlusion, then the cornea
 * whose fragment traces the iris; again, blended, where it fades round the camera. */
export function createEyeballDraw({
  device,
  geometry,
  nerveSheathChart,
  pipeline,
  uploadMesh,
}: EyeSubLayerContext): EyeSubLayerDraw {
  const nerve = geometry.opticNerve;
  const cut = nerve.filter((surface) => surface.material === EYE_SHELL_MATERIALS.nerveCut);
  const sheath = nerve.filter((surface) => surface.material !== EYE_SHELL_MATERIALS.nerveCut);
  // The nerve's axis runs from the globe centre to its cut end's centroid.
  const nerveEnd = nerveEndConstants(nerve);
  const occludedDraws = [
    { label: 'eye-sclera', parts: [geometry.sclera], code: scleraFragmentCode },
    {
      label: 'eye-nerve-sheath',
      parts: sheath,
      code: nerveSheathFragmentCode,
      constants: { ...nerveSheathChartConstants(nerveSheathChart), ...nerveEnd },
      // Both faces: inside its fading end the back faces fill in for the solid nerve.
      cullMode: 'none' as const,
    },
    { label: 'eye-nerve-cut', parts: cut, code: nerveCutFragmentCode, constants: nerveEnd },
  ]
    .filter(({ parts }) => parts.length > 0)
    .map(({ label, parts, code, constants, cullMode }) => ({
      pipeline: pipeline(label, code, constants, cullMode ?? 'back', vertexOccludedCode, {
        occluded: true,
      }),
      mesh: uploadMesh(label, mergeMeshParts(parts)),
      occlusion: uploadVertexBuffer(device, `${label}-occlusion`, surfaceOcclusion(parts)),
    }));
  const corneaPipeline = pipeline('eye-cornea', corneaFragmentCode);
  const corneaNearPipeline = pipeline(
    'eye-cornea-near',
    corneaFragmentCode,
    { NEAR_PASS: 1 },
    'back',
    undefined,
    { blended: true },
  );
  const cornea = uploadMesh('eye-cornea', geometry.cornea);
  const meshes = [...occludedDraws.map(({ mesh }) => mesh), cornea];
  return {
    draw(pass) {
      for (const { pipeline, mesh, occlusion } of occludedDraws) {
        pass.setVertexBuffer(OCCLUSION_SLOT, occlusion);
        drawEyeMesh(pass, pipeline, mesh);
      }
      drawEyeMesh(pass, corneaPipeline, cornea);
    },
    drawNear(pass) {
      drawEyeMesh(pass, corneaNearPipeline, cornea);
    },
    meshes,
    twoSided: false,
    destroy() {
      for (const { occlusion } of occludedDraws) occlusion.destroy();
      for (const mesh of meshes) for (const buffer of mesh.buffers) buffer.destroy();
    },
  };
}
