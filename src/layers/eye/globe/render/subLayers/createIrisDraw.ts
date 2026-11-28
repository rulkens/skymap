import irisBackFragmentCode from '../../../../../services/gpu/shaders/eye/irisBackFragment.wesl?static';
import irisFragmentCode from '../../../../../services/gpu/shaders/eye/irisFragment.wesl?static';
import vertexIrisCode from '../../../../../services/gpu/shaders/eye/vertexIris.wesl?static';
import type { EyeSubLayerContext } from '../../@types/subLayers/EyeSubLayerContext';
import type { EyeSubLayerDraw } from '../../@types/subLayers/EyeSubLayerDraw';
import { EYE_IRIS_BACK_MATERIAL } from '../../data/eyeGlbNodes.constants';
import { drawEyeMesh } from '../../utils/drawEyeMesh';
import { mergeMeshParts } from '../../utils/mergeMeshParts';
import { splitTriangles } from '../../utils/mesh/splitTriangles';

/** The iris mesh, for views from behind or through a cut: its front the traced iris's own map and
 * remap (irisFragment.wesl), its back the pigment epithelium (irisBackFragment.wesl); both faces
 * drawn. From outside the cornea's fragment traces the iris and its depth hides this mesh. The
 * vertex stage moves the rest-pupil mesh onto the traced iris for the view's pupil (vertexIris.wesl).
 * The model's back reaches round the margin onto its front; that upper half of the roll draws as
 * the front, the photo wrapped down to the waist as the trace draws it (iris.wesl `rollAlbedo`). */
export function createIrisDraw({
  geometry,
  pipeline,
  uploadMesh,
}: EyeSubLayerContext): EyeSubLayerDraw {
  const surfaces = geometry.surfaces.iris;
  const { centreRadiusMm, centreZMm } = geometry.irisMargin;
  const backs = surfaces
    .filter((surface) => surface.material === EYE_IRIS_BACK_MATERIAL)
    .map((surface) =>
      splitTriangles(surface, (x, y, z) => z > centreZMm && Math.hypot(x, y) < centreRadiusMm),
    );
  const draws = [
    {
      label: 'eye-iris-front',
      parts: [
        ...surfaces.filter((surface) => surface.material !== EYE_IRIS_BACK_MATERIAL),
        ...backs.map(([lip]) => lip),
      ],
      code: irisFragmentCode,
    },
    {
      label: 'eye-iris-back',
      parts: backs.map(([, back]) => back),
      code: irisBackFragmentCode,
    },
  ]
    .filter(({ parts }) => parts.length > 0)
    .map(({ label, parts, code }) => ({
      pipeline: pipeline(label, code, undefined, 'none', vertexIrisCode),
      mesh: uploadMesh(label, mergeMeshParts(parts)),
    }));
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
