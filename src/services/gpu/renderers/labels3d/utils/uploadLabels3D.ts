import type { FontId } from '../../../../../@types/data/FontId';
import type { Label3D } from '../../../../../@types/rendering/Label3D';
import type { LoadedFontAtlases } from '../../../../../@types/rendering/LoadedFontAtlases';
import { FONT_IDS } from '../../../../../data/fonts';
import { writeUniforms } from '../../../../../utils/gpu/writeUniforms';
import { layoutLabel } from '../../../labelLayout/labelLayout';
import VERTEX from '../../../shaders/labels3d/vertex.wesl?static';
import { LABEL3D_GLYPH_INSTANCE_BYTES } from '../data/label3DGlyphInstanceBytes';
import { LABEL3D_MAX_GLYPHS } from '../data/label3DMaxGlyphs';
import { LABEL3D_MAX_LABELS } from '../data/label3DMaxLabels';
import type { Label3DRenderer } from '../@types/Label3DRenderer';

const LABEL_LAYOUT = VERTEX.structs.Label3DData.storage;
const LABEL_SCRATCH = new Float32Array((LABEL3D_MAX_LABELS * LABEL_LAYOUT.size) / 4);
const GLYPH_WORDS = LABEL3D_GLYPH_INSTANCE_BYTES / 4;
// f32 and u32 views of one buffer: the glyph's index fields are u32 beside its f32 rect.
const GLYPH_BYTES = new ArrayBuffer(LABEL3D_MAX_GLYPHS * LABEL3D_GLYPH_INSTANCE_BYTES);
const GLYPH_F32 = new Float32Array(GLYPH_BYTES);
const GLYPH_U32 = new Uint32Array(GLYPH_BYTES);
// FontId -> texture_2d_array layer, so a glyph costs a lookup and not a FONT_IDS.indexOf.
const LAYER_OF: Readonly<Record<string, number>> = Object.fromEntries(
  FONT_IDS.map((id, layer) => [id, layer]),
);

/**
 * Pack and upload `labels` (laid out with `metricsByFont`), dropping any past the buffers'
 * capacity, and return the glyph instances written; a later call replaces the earlier one.
 */
export function uploadLabels3D(
  renderer: Label3DRenderer,
  metricsByFont: LoadedFontAtlases['metricsByFont'],
  labels: readonly Label3D[],
): number {
  const { device, resources } = renderer;
  const labelCount = Math.min(labels.length, LABEL3D_MAX_LABELS);
  let glyphCount = 0;
  for (let li = 0; li < labelCount; li++) {
    const label = labels[li]!;
    const p = label.placement;
    const alpha = label.color[3];
    writeUniforms(
      LABEL_LAYOUT,
      LABEL_SCRATCH,
      {
        center: p.center,
        radiusMpc: p.radiusMpc,
        planeNormal: p.planeNormal,
        emMpc: label.emMpc,
        referenceDir: p.referenceDir,
        startAngleRad: p.startAngleRad,
        // Straight RGBA to premultiplied at the write boundary.
        color: [label.color[0] * alpha, label.color[1] * alpha, label.color[2] * alpha, alpha],
        fadeAlpha: label.fadeAlpha ?? 1,
        repeatCount: label.repeatCount,
      },
      li * LABEL_LAYOUT.size,
    );

    const quads = layoutLabel(label.text, metricsByFont[label.font as FontId], 'center', 'center');
    const fontIndex = LAYER_OF[label.font]!;
    for (let rep = 0; rep < label.repeatCount && glyphCount < LABEL3D_MAX_GLYPHS; rep++) {
      for (const q of quads) {
        if (glyphCount >= LABEL3D_MAX_GLYPHS) break;
        const at = glyphCount * GLYPH_WORDS;
        GLYPH_F32[at + 0] = q.localOffsetX;
        GLYPH_F32[at + 1] = q.localOffsetY;
        GLYPH_F32[at + 2] = q.localSizeW;
        GLYPH_F32[at + 3] = q.localSizeH;
        GLYPH_F32[at + 4] = q.uvU0;
        GLYPH_F32[at + 5] = q.uvV0;
        GLYPH_F32[at + 6] = q.uvU1;
        GLYPH_F32[at + 7] = q.uvV1;
        GLYPH_U32[at + 8] = li;
        GLYPH_U32[at + 9] = rep;
        GLYPH_U32[at + 10] = fontIndex;
        glyphCount++;
      }
    }
  }
  // writeBuffer's offset and size count ELEMENTS of the typed array passed, not bytes.
  if (labelCount > 0) {
    device.queue.writeBuffer(
      resources.labels,
      0,
      LABEL_SCRATCH,
      0,
      (labelCount * LABEL_LAYOUT.size) / 4,
    );
  }
  if (glyphCount > 0) {
    device.queue.writeBuffer(resources.instances, 0, GLYPH_F32, 0, glyphCount * GLYPH_WORDS);
  }
  return glyphCount;
}
