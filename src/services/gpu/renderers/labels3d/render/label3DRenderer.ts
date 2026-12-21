import type { Label3DRenderer } from '../@types/Label3DRenderer';
import type { LoadedFontAtlases } from '../../../../../@types/rendering/LoadedFontAtlases';
import { FONT_IDS } from '../../../../../data/fonts';
import { CAMERA_UNIFORM_BYTES } from '../../../lib/cameraUniforms';
import { UNIT_QUAD_STRIP_CORNERS } from '../../../lib/unitQuad';
import { createRenderer } from '../../../createRenderer';
import { rendererDef } from '../../../rendererDef';
import { scratch } from '../../../resources/scratch';
import { storageBuffer } from '../../../resources/storageBuffer';
import { textureSpec } from '../../../resources/textureSpec';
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
 * HDR target, so there is no swap-format rebuild.
 */
export function createLabel3DRenderer(
  device: GPUDevice,
  targetFormat: GPUTextureFormat,
  atlases: LoadedFontAtlases,
): Label3DRenderer {
  const { atlas } = atlases.metricsByFont[FONT_IDS[0]!];
  return createRenderer(
    device,
    rendererDef({
      label: 'label3D',
      pipelines: { glyphs: label3DPipeline({ targetFormat }) },
      resources: {
        uniforms: uniformBuffer(CAMERA_UNIFORM_BYTES),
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
        atlas: textureSpec(
          {
            size: [atlas.width, atlas.height, FONT_IDS.length],
            format: 'rgba8unorm',
            usage:
              GPUTextureUsage.TEXTURE_BINDING |
              GPUTextureUsage.COPY_DST |
              GPUTextureUsage.RENDER_ATTACHMENT,
          },
          { layers: atlases.bitmaps },
        ),
        sampler: LABEL3D_ATLAS_SAMPLER,
      },
    }),
  );
}
