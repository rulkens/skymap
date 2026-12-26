import type { Label3DRenderer } from '../@types/Label3DRenderer';
import type { LoadedFontAtlases } from '../../../../../@types/rendering/LoadedFontAtlases';
import { UNIT_QUAD_STRIP_CORNERS } from '../../../lib/unitQuad';
import { createRenderer } from '../../../createRenderer';
import { rendererDef } from '../../../rendererDef';
import { scratch } from '../../../resources/scratch';
import { storageBuffer } from '../../../resources/storageBuffer';
import { keyed } from '../../../resources/keyed';
import { fontAtlasTexture } from '../../labels/render/textures/fontAtlasTexture';
import { uniformBuffer } from '../../../resources/uniformBuffer';
import { vertexBuffer } from '../../../resources/vertexBuffer';
import { LABEL3D_ATLAS_SAMPLER } from './samplers/label3DAtlasSampler';
import { LABEL3D_MAX_GLYPHS } from '../data/label3DMaxGlyphs.constants';
import { LABEL3D_MAX_LABELS } from '../data/label3DMaxLabels.constants';
import VERTEX from '../../../shaders/labels3d/vertex.wesl?static';
import { LABEL3D_VERTEX_LAYOUT } from './layouts/label3DVertexLayout';
import { label3DPipeline } from './pipelines/label3DPipeline';

/**
 * label3DRenderer: world-geometry lettering (the Zone of Avoidance caption), a per-label storage
 * buffer plus per-glyph instances, the same split the 2D label renderer uses. Draws into the
 * HDR target, so there is no swap-format rebuild. The font atlas arrives with the first upload
 * after the fonts land; nothing draws before it.
 */
export function createLabel3DRenderer(
  device: GPUDevice,
  targetFormat: GPUTextureFormat,
): Label3DRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'label3D',
      pipelines: { glyphs: label3DPipeline({ targetFormat }) },
      resources: {
        uniforms: uniformBuffer(VERTEX.structs.CameraOnlyUniforms.uniform.size),
        labels: storageBuffer(LABEL3D_MAX_LABELS * VERTEX.structs.Label3DData.storage.size),
        instances: vertexBuffer(LABEL3D_MAX_GLYPHS * LABEL3D_VERTEX_LAYOUT[1].arrayStride),
        corners: vertexBuffer(UNIT_QUAD_STRIP_CORNERS.byteLength, UNIT_QUAD_STRIP_CORNERS),
        labelStaging: scratch({
          floats: (LABEL3D_MAX_LABELS * VERTEX.structs.Label3DData.storage.size) / 4,
        }),
        localOffset: scratch({ floats: LABEL3D_MAX_GLYPHS * 2 }),
        localSize: scratch({ floats: LABEL3D_MAX_GLYPHS * 2 }),
        uvRect: scratch({ floats: LABEL3D_MAX_GLYPHS * 4 }),
        labelIndex: scratch({ floats: LABEL3D_MAX_GLYPHS }),
        repeatIndex: scratch({ floats: LABEL3D_MAX_GLYPHS }),
        fontIndex: scratch({ floats: LABEL3D_MAX_GLYPHS }),
        // One texture_2d_array layer per registered font; a glyph's fontIndex picks the layer.
        atlas: keyed((key, atlases: LoadedFontAtlases) => ({
          texture: fontAtlasTexture(atlases),
        })),
        sampler: LABEL3D_ATLAS_SAMPLER,
      },
    }),
  );
}
