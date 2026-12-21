/**
 * labelRenderer: one label director's records as MSDF glyph quads plus a leader quad per record,
 * premultiplied OVER on the swap chain (post tone-map UI overlay, not emissive). All three
 * occlusion variants (none, sampled body depth, dome mask) are declared up front; a draw picks
 * its pair from the occlusion it is handed. Buffers are sized to the director's fixed record
 * and glyph capacity, so nothing grows.
 */

import type { LabelRenderer } from '../@types/LabelRenderer';
import type { LabelRendererOptions } from '../@types/LabelRendererOptions';
import { FONT_IDS } from '../../../../../data/fonts';
import { GLYPH_INSTANCE_BYTES } from '../../../../../data/labels/glyphInstanceBytes';
import {
  LABEL_GLYPH_CAPACITY,
  LABEL_RECORD_CAPACITY,
} from '../../../../../data/labels/labelRecordCapacity';
import { LABEL_RECORD_WORDS } from '../../../../../data/labels/labelRecordLayout';
import VERTEX from '../../../shaders/labels/vertex.wesl?static';
import { packLabelStyleTable } from '../../../../../utils/labels/packLabelStyleTable';
import { UNIT_QUAD_STRIP_CORNERS } from '../../../lib/unitQuad';
import { createRenderer } from '../../../createRenderer';
import { rendererDef } from '../../../rendererDef';
import { storageBuffer } from '../../../resources/storageBuffer';
import { textureSpec } from '../../../resources/textureSpec';
import { uniformBuffer } from '../../../resources/uniformBuffer';
import { vertexBuffer } from '../../../resources/vertexBuffer';
import { OCCLUSION_DEPTH_UNIFORM_BYTES } from '../occlusionCoverageGroup';
import { LABEL_ATLAS_SAMPLER } from '../data/labelAtlasSampler.constants';
import { uploadFontAtlases } from '../../../resources/uploadFontAtlases';
import { labelPipeline } from './pipelines/labelPipeline';

export function createLabelRenderer(
  device: GPUDevice,
  { targetFormat, atlases }: LabelRendererOptions,
): LabelRenderer {
  // Every atlas layer has the same size (buildFontAtlas asserts it), so the first font sizes the texture.
  const { atlas } = atlases.metricsByFont[FONT_IDS[0]!];
  const styleTable = packLabelStyleTable();
  const labels = createRenderer(
    device,
    rendererDef({
      label: 'label',
      specs: {
        plainGlyphs: labelPipeline({ variant: 'plain', entry: 'glyphs', targetFormat }),
        plainLeaders: labelPipeline({ variant: 'plain', entry: 'leaders', targetFormat }),
        occludeGlyphs: labelPipeline({ variant: 'occlude', entry: 'glyphs', targetFormat }),
        occludeLeaders: labelPipeline({ variant: 'occlude', entry: 'leaders', targetFormat }),
        maskGlyphs: labelPipeline({ variant: 'mask', entry: 'glyphs', targetFormat }),
        maskLeaders: labelPipeline({ variant: 'mask', entry: 'leaders', targetFormat }),
      },
      resources: {
        uniforms: uniformBuffer('label-uniforms', VERTEX.structs.RecordUniforms.uniform.size),
        records: storageBuffer(
          'label-records',
          LABEL_RECORD_CAPACITY * LABEL_RECORD_WORDS * Float32Array.BYTES_PER_ELEMENT,
        ),
        styles: storageBuffer('label-styles', styleTable.byteLength, styleTable),
        glyphs: vertexBuffer('label-glyphs', LABEL_GLYPH_CAPACITY * GLYPH_INSTANCE_BYTES),
        corners: vertexBuffer(
          'label-corners',
          UNIT_QUAD_STRIP_CORNERS.byteLength,
          UNIT_QUAD_STRIP_CORNERS,
        ),
        depthFrame: uniformBuffer('label-depth-frame', OCCLUSION_DEPTH_UNIFORM_BYTES),
        // One 2D-array texture, a layer per font. RENDER_ATTACHMENT is required by
        // `copyExternalImageToTexture` on some platforms.
        atlas: textureSpec('label-atlas', {
          size: [atlas.width, atlas.height, FONT_IDS.length],
          format: 'rgba8unorm',
          usage:
            GPUTextureUsage.TEXTURE_BINDING |
            GPUTextureUsage.COPY_DST |
            GPUTextureUsage.RENDER_ATTACHMENT,
        }),
        sampler: LABEL_ATLAS_SAMPLER,
      },
    }),
  );
  uploadFontAtlases(device, labels.resources.atlas, atlases);
  return labels;
}
