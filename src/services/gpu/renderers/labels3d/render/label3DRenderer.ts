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
import { uploadFontAtlases } from '../../../resources/uploadFontAtlases';
import { vertexBuffer } from '../../../resources/vertexBuffer';
import { LABEL3D_ATLAS_SAMPLER } from '../data/label3DAtlasSampler.constants';
import { LABEL3D_GLYPH_INSTANCE_BYTES } from '../data/label3DGlyphInstanceBytes.constants';
import { LABEL3D_MAX_GLYPHS } from '../data/label3DMaxGlyphs.constants';
import { LABEL3D_MAX_LABELS } from '../data/label3DMaxLabels.constants';
import VERTEX from '../../../shaders/labels3d/vertex.wesl?static';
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
  const labels = createRenderer(
    device,
    rendererDef({
      label: 'label3D',
      specs: { glyphs: label3DPipeline({ targetFormat }) },
      resources: {
        uniforms: uniformBuffer('label3d-uniforms', CAMERA_UNIFORM_BYTES),
        labels: storageBuffer(
          'label3d-storage',
          LABEL3D_MAX_LABELS * VERTEX.structs.Label3DData.storage.size,
        ),
        instances: vertexBuffer(
          'label3d-instances',
          LABEL3D_MAX_GLYPHS * LABEL3D_GLYPH_INSTANCE_BYTES,
        ),
        corners: vertexBuffer(
          'label3d-corners',
          UNIT_QUAD_STRIP_CORNERS.byteLength,
          UNIT_QUAD_STRIP_CORNERS,
        ),
        labelStaging: scratch('label3d-label-staging', {
          floats: (LABEL3D_MAX_LABELS * VERTEX.structs.Label3DData.storage.size) / 4,
        }),
        glyphStaging: scratch('label3d-glyph-staging', {
          bytes: LABEL3D_MAX_GLYPHS * LABEL3D_GLYPH_INSTANCE_BYTES,
        }),
        // One texture_2d_array layer per registered font; a glyph's fontIndex picks the layer.
        atlas: textureSpec('label3d-atlas', {
          size: [atlas.width, atlas.height, FONT_IDS.length],
          format: 'rgba8unorm',
          usage:
            GPUTextureUsage.TEXTURE_BINDING |
            GPUTextureUsage.COPY_DST |
            GPUTextureUsage.RENDER_ATTACHMENT,
        }),
        sampler: LABEL3D_ATLAS_SAMPLER,
      },
    }),
  );
  uploadFontAtlases(device, labels.resources.atlas, atlases);
  return labels;
}
