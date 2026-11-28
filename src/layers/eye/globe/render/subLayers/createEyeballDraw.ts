import corneaFragmentCode from '../../../../../services/gpu/shaders/eye/corneaFragment.wesl?static';
import nerveCutFragmentCode from '../../../../../services/gpu/shaders/eye/nerveCutFragment.wesl?static';
import nerveSheathFragmentCode from '../../../../../services/gpu/shaders/eye/nerveSheathFragment.wesl?static';
import scleraFragmentCode from '../../../../../services/gpu/shaders/eye/scleraFragment.wesl?static';
import type { EyeSubLayerContext } from '../../@types/subLayers/EyeSubLayerContext';
import type { EyeSubLayerDraw } from '../../@types/subLayers/EyeSubLayerDraw';
import { EYE_SHELL_MATERIALS } from '../../data/eyeGlbNodes.constants';
import { drawEyeMesh } from '../../utils/drawEyeMesh';
import { meshCentroid } from '../../utils/mesh/meshCentroid';
import { mergeMeshParts } from '../../utils/mergeMeshParts';
import { nerveSheathChartConstants } from '../../utils/nerveSheathChartConstants';

/** The globe from outside: sclera, the optic nerve's sheath and cut end (their own tissue, the
 * sheath turning into the sclera at its foot), then the cornea whose fragment traces the iris. */
export function createEyeballDraw({
  geometry,
  nerveSheathChart,
  pipeline,
  uploadMesh,
}: EyeSubLayerContext): EyeSubLayerDraw {
  const nerve = geometry.opticNerve;
  const cut = nerve.filter((surface) => surface.material === EYE_SHELL_MATERIALS.nerveCut);
  const sheath = nerve.filter((surface) => surface.material !== EYE_SHELL_MATERIALS.nerveCut);
  // The nerve's axis runs from the globe centre to its cut end's centroid.
  const [cutX, cutY, cutZ] = meshCentroid(cut.length > 0 ? cut : nerve);
  const nerveDraws = [
    {
      label: 'eye-nerve-sheath',
      parts: sheath,
      code: nerveSheathFragmentCode,
      constants: nerveSheathChartConstants(nerveSheathChart),
    },
    {
      label: 'eye-nerve-cut',
      parts: cut,
      code: nerveCutFragmentCode,
      constants: { NERVE_CUT_X: cutX, NERVE_CUT_Y: cutY, NERVE_CUT_Z: cutZ },
    },
  ]
    .filter(({ parts }) => parts.length > 0)
    .map(({ label, parts, code, constants }) => ({
      pipeline: pipeline(label, code, constants),
      mesh: uploadMesh(label, mergeMeshParts(parts)),
    }));
  const corneaPipeline = pipeline('eye-cornea', corneaFragmentCode);
  const scleraPipeline = pipeline('eye-sclera', scleraFragmentCode);
  const cornea = uploadMesh('eye-cornea', geometry.cornea);
  const sclera = uploadMesh('eye-sclera', geometry.sclera);
  const meshes = [sclera, ...nerveDraws.map(({ mesh }) => mesh), cornea];
  return {
    draw(pass) {
      drawEyeMesh(pass, scleraPipeline, sclera);
      for (const { pipeline, mesh } of nerveDraws) drawEyeMesh(pass, pipeline, mesh);
      drawEyeMesh(pass, corneaPipeline, cornea);
    },
    meshes,
    twoSided: false,
    destroy() {
      for (const mesh of meshes) for (const buffer of mesh.buffers) buffer.destroy();
    },
  };
}
