import type { LabelRecords } from '../../../../../../@types/rendering/LabelRecords';
import type { LabelRecordView } from '../../../../../../@types/rendering/LabelRecordView';
import type { OverlaySceneOcclusion } from '../../../../../../@types/rendering/OverlaySceneOcclusion';
import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import type { LabelDef } from '../../@types/LabelDef';
import VERTEX from '../../../../shaders/labels/vertex.wesl?static';
import { LABEL_EM_PX_RETUNE } from '../../../../../../data/labels/labelSizingDefaults';
import {
  HOVERED_LABEL_WHITEN,
  SELECTED_LABEL_WHITEN,
} from '../../../../../../data/labels/labelHighlightWhiten';
import { LABEL_TEXT_PX } from '../../../../../../data/labels/labelTextPx';
import { writeUniformBuffer } from '../../../../../../utils/gpu/writeUniformBuffer';
import { bindGroup } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { texture2dArrayView } from '../../../../resources/texture2dArrayView';
import {
  OCCLUSION_COVERAGE_GROUP_INDEX,
  createOcclusionCoverageBindGroup,
  writeOcclusionDepthFrame,
} from '../../occlusionCoverageGroup';
import { OUTPUT_PROJECTION_KIND_CODE } from '../../data/outputProjectionKindCode.constants';
import { FONT_ATLAS_KEY } from '../../data/fontAtlasKey.constants';
import { labelGlyphCountOf } from '../../utils/labelGlyphCountOf';
import { LABEL_LAYOUT } from '../layouts/labelLayout';
import { LABEL_OCCLUSION_MASK_LAYOUT } from '../layouts/labelOcclusionMaskLayout';

const RECORD_UNIFORMS = VERTEX.structs.RecordUniforms.uniform;

/**
 * Draw the records (leaders first, so the glyphs composite over the line where they meet; the
 * shader collapses the quad of a record without one). `scene` fills group 1 so fragments fade
 * behind the foreground bodies, through the pipeline pair of its kind; without it the draw is
 * plain, a valid draw and not an occlusion draw with group 1 unbound.
 */
export const drawLabels: DrawFn<
  LabelDef,
  [records: LabelRecords, view: LabelRecordView, scene?: OverlaySceneOcclusion]
> = (pass, labels, records, view, scene) => {
  const { device, pipelines, resources } = labels;
  // A renderer rebuilt for a new swap format has no atlas until its next upload.
  const atlas = resources.atlas.cache.get(FONT_ATLAS_KEY);
  if (records.count === 0 || atlas === undefined) return;
  const { projection } = view;

  writeUniformBuffer(device, resources.uniforms, RECORD_UNIFORMS, {
    out: { ...projection, kind: OUTPUT_PROJECTION_KIND_CODE[projection.kind] },
    hoveredPick: view.hoveredPick ?? 0,
    selectedPick: view.selectedPick ?? 0,
    minTextPx: LABEL_TEXT_PX.min * projection.pxScale,
    maxTextPx: LABEL_TEXT_PX.max * projection.pxScale,
    emRetune: LABEL_EM_PX_RETUNE,
    hoveredWhiten: HOVERED_LABEL_WHITEN,
    selectedWhiten: SELECTED_LABEL_WHITEN,
  });

  let leaders = pipelines.plainLeaders;
  let glyphs = pipelines.plainGlyphs;
  if (scene?.kind === 'mask') {
    pass.setBindGroup(
      OCCLUSION_COVERAGE_GROUP_INDEX,
      bindGroup(device, LABEL_OCCLUSION_MASK_LAYOUT, { occlusionMaskTex: scene.maskView }),
    );
    leaders = pipelines.maskLeaders;
    glyphs = pipelines.maskGlyphs;
  } else if (scene) {
    writeOcclusionDepthFrame(device, resources.depthFrame, scene.frame, projection.sizePx);
    pass.setBindGroup(
      OCCLUSION_COVERAGE_GROUP_INDEX,
      createOcclusionCoverageBindGroup(device, scene, resources.depthFrame),
    );
    leaders = pipelines.occludeLeaders;
    glyphs = pipelines.occludeGlyphs;
  }

  pass.setPipeline(leaders);
  pass.setBindGroup(
    0,
    bindGroup(device, LABEL_LAYOUT, {
      recordUniforms: resources.uniforms,
      records: resources.records,
      atlas: texture2dArrayView(atlas.texture),
      atlasSampler: resources.sampler,
      styles: resources.styles,
    }),
  );
  pass.setVertexBuffer(0, resources.corners);
  pass.draw(4, records.count, 0, 0);

  const glyphCount = labelGlyphCountOf(records);
  if (glyphCount === 0) return;
  pass.setPipeline(glyphs);
  pass.setVertexBuffer(1, resources.glyphs);
  // Every dark edge, then every letter (`VsIn.vertexIndex`).
  pass.draw(4, glyphCount, 0, 0);
  pass.draw(4, glyphCount, 4, 0);
};
