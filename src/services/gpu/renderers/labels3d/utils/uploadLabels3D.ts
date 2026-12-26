import type { FontId } from '../../../../../@types/data/FontId';
import type { Label3D } from '../../../../../@types/rendering/Label3D';
import type { LoadedFontAtlases } from '../../../../../@types/rendering/LoadedFontAtlases';
import { FONT_IDS } from '../../../../../data/fonts';
import { writeUniforms } from '../../../../../utils/gpu/writeUniforms';
import { writeVertices } from '../../../../../utils/gpu/writeVertices';
import { layoutLabel } from '../../../labelLayout/labelLayout';
import { resourcesFor } from '../../../resources/resourcesFor';
import { FONT_ATLAS_KEY } from '../../labels/data/fontAtlasKey.constants';
import VERTEX from '../../../shaders/labels3d/vertex.wesl?static';
import { LABEL3D_MAX_GLYPHS } from '../data/label3DMaxGlyphs.constants';
import { LABEL3D_MAX_LABELS } from '../data/label3DMaxLabels.constants';
import type { Label3DRenderer } from '../@types/Label3DRenderer';
import { LABEL3D_VERTEX_LAYOUT } from '../render/layouts/label3DVertexLayout';

const LABEL_LAYOUT = VERTEX.structs.Label3DData.storage;
// FontId -> texture_2d_array layer, so a glyph costs a lookup and not a FONT_IDS.indexOf.
const LAYER_OF: Readonly<Record<string, number>> = Object.fromEntries(
  FONT_IDS.map((id, layer) => [id, layer]),
);

/**
 * Pack and upload `labels` (laid out with the atlases' metrics), dropping any past the buffers'
 * capacity, and return the glyph instances written; a later call replaces the earlier one. The
 * first call also makes the renderer's font atlas texture.
 */
export function uploadLabels3D(
  renderer: Label3DRenderer,
  atlases: LoadedFontAtlases,
  labels: readonly Label3D[],
): number {
  const { device, resources } = renderer;
  const { metricsByFont } = atlases;
  resourcesFor(device, resources.atlas, FONT_ATLAS_KEY, atlases);
  const { labelStaging, localOffset, localSize, uvRect, labelIndex, repeatIndex, fontIndex } =
    resources;
  const labelCount = Math.min(labels.length, LABEL3D_MAX_LABELS);
  let glyphCount = 0;
  for (let li = 0; li < labelCount; li++) {
    const label = labels[li]!;
    const p = label.placement;
    const alpha = label.color[3];
    writeUniforms(
      LABEL_LAYOUT,
      labelStaging,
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
    const fontLayer = LAYER_OF[label.font]!;
    for (let rep = 0; rep < label.repeatCount && glyphCount < LABEL3D_MAX_GLYPHS; rep++) {
      for (const q of quads) {
        if (glyphCount >= LABEL3D_MAX_GLYPHS) break;
        localOffset[glyphCount * 2] = q.localOffsetX;
        localOffset[glyphCount * 2 + 1] = q.localOffsetY;
        localSize[glyphCount * 2] = q.localSizeW;
        localSize[glyphCount * 2 + 1] = q.localSizeH;
        uvRect[glyphCount * 4] = q.uvU0;
        uvRect[glyphCount * 4 + 1] = q.uvV0;
        uvRect[glyphCount * 4 + 2] = q.uvU1;
        uvRect[glyphCount * 4 + 3] = q.uvV1;
        labelIndex[glyphCount] = li;
        repeatIndex[glyphCount] = rep;
        fontIndex[glyphCount] = fontLayer;
        glyphCount++;
      }
    }
  }
  // writeBuffer's offset and size count ELEMENTS of the typed array passed, not bytes.
  if (labelCount > 0) {
    device.queue.writeBuffer(
      resources.labels,
      0,
      labelStaging,
      0,
      (labelCount * LABEL_LAYOUT.size) / 4,
    );
  }
  if (glyphCount > 0) {
    writeVertices(
      device,
      resources.instances,
      LABEL3D_VERTEX_LAYOUT[1],
      { localOffset, localSize, uvRect, labelIndex, repeatIndex, fontIndex },
      glyphCount,
    );
  }
  return glyphCount;
}
