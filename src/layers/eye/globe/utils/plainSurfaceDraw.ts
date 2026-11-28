import plainSurfaceFragmentCode from '../../../../services/gpu/shaders/eye/plainSurfaceFragment.wesl?static';
import type { EyePlainPiece } from '../@types/subLayers/EyePlainPiece';
import type { EyeSubLayerContext } from '../@types/subLayers/EyeSubLayerContext';
import type { EyeSubLayerDraw } from '../@types/subLayers/EyeSubLayerDraw';
import { drawEyeMesh } from './drawEyeMesh';
import { mergeMeshParts } from './mergeMeshParts';

/** A two-sided sub-layer of flat-coloured pieces (shaders/eye/plainSurfaceFragment.wesl), one
 * pipeline per piece, over the shared vertex stage or `vertexCode`; a piece whose surfaces the
 * file lacks is left out. */
export function plainSurfaceDraw(
  { pipeline, uploadMesh }: EyeSubLayerContext,
  pieces: readonly EyePlainPiece[],
  vertexCode?: string,
): EyeSubLayerDraw {
  const draws = pieces
    .filter(({ surfaces }) => surfaces.length > 0)
    .map(({ label, surfaces, look }) => ({
      pipeline: pipeline(
        label,
        plainSurfaceFragmentCode,
        {
          ALBEDO_R: look.albedo[0],
          ALBEDO_G: look.albedo[1],
          ALBEDO_B: look.albedo[2],
          GLOSS: look.gloss,
        },
        'none',
        vertexCode,
      ),
      mesh: uploadMesh(label, mergeMeshParts(surfaces)),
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
