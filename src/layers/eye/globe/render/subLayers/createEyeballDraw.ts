import corneaFragmentCode from '../../../../../services/gpu/shaders/eye/corneaFragment.wesl?static';
import scleraFragmentCode from '../../../../../services/gpu/shaders/eye/scleraFragment.wesl?static';
import type { EyeSubLayerContext } from '../../@types/subLayers/EyeSubLayerContext';
import type { EyeSubLayerDraw } from '../../@types/subLayers/EyeSubLayerDraw';
import { drawEyeMesh } from '../../utils/drawEyeMesh';

/** The globe from outside: sclera, then the cornea whose fragment traces the iris behind it. */
export function createEyeballDraw({
  geometry,
  pipeline,
  uploadMesh,
}: EyeSubLayerContext): EyeSubLayerDraw {
  const corneaPipeline = pipeline('eye-cornea', corneaFragmentCode);
  const scleraPipeline = pipeline('eye-sclera', scleraFragmentCode);
  const cornea = uploadMesh('eye-cornea', geometry.cornea);
  const sclera = uploadMesh('eye-sclera', geometry.sclera);
  return {
    draw(pass) {
      drawEyeMesh(pass, scleraPipeline, sclera);
      drawEyeMesh(pass, corneaPipeline, cornea);
    },
    meshes: [sclera, cornea],
    twoSided: false,
    destroy() {
      for (const buffer of [...cornea.buffers, ...sclera.buffers]) buffer.destroy();
    },
  };
}
