import lensFragmentCode from '../../../../../services/gpu/shaders/eye/lensFragment.wesl?static';
import type { EyeSubLayerContext } from '../../@types/subLayers/EyeSubLayerContext';
import type { EyeSubLayerDraw } from '../../@types/subLayers/EyeSubLayerDraw';
import { drawEyeMesh } from '../../utils/drawEyeMesh';
import { meshBounds } from '../../utils/mesh/meshBounds';
import { mergeMeshParts } from '../../utils/mergeMeshParts';
import { refractionConstants } from '../../utils/refractionConstants';

/** The lens, clear (shaders/eye/lensFragment.wesl): blended after everything opaque, its back
 * faces and then its front, which for one convex body is back to front without sorting; a front
 * face that refracts covers its back face. From outside the cornea's fragment traces the lens
 * front through the pupil and its depth hides this. */
export function createLensDraw({
  geometry,
  retinaMaterial,
  pipeline,
  uploadMesh,
}: EyeSubLayerContext): EyeSubLayerDraw {
  const surfaces = geometry.surfaces.lens;
  if (surfaces.length === 0) return { draw() {}, meshes: [], twoSided: true, destroy() {} };
  const [min, max] = meshBounds(surfaces);
  const constants = {
    ...refractionConstants(retinaMaterial, geometry.surfaces),
    LENS_CENTRE_Z: 0.5 * (min[2] + max[2]),
    LENS_RADIUS: 0.5 * (max[0] - min[0]),
    LENS_HALF_THICKNESS: 0.5 * (max[2] - min[2]),
  };
  const faces = (['front', 'back'] as const).map((cullMode) =>
    pipeline(`eye-lens-cull-${cullMode}`, lensFragmentCode, constants, cullMode, undefined, {
      blended: true,
    }),
  );
  const mesh = uploadMesh('eye-lens', mergeMeshParts(surfaces));
  return {
    draw(pass) {
      for (const face of faces) drawEyeMesh(pass, face, mesh);
    },
    meshes: [mesh],
    twoSided: true,
    blended: true,
    destroy() {
      for (const buffer of mesh.buffers) buffer.destroy();
    },
  };
}
