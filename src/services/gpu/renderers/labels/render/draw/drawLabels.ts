import type { LabelRecords } from '../../../../../../@types/rendering/LabelRecords';
import type { LabelRecordView } from '../../../../../../@types/rendering/LabelRecordView';
import type { OverlaySceneOcclusion } from '../../../../../../@types/rendering/OverlaySceneOcclusion';
import type { Ready } from '../../../../../../@types/rendering/Ready';
import type { LabelDef } from '../../@types/LabelDef';
import { bindGroupLayout } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import VERTEX from '../../../../shaders/labels/vertex.wesl?static';
import { LABEL_EM_PX_RETUNE } from '../../../../../../data/labels/labelSizingDefaults';
import {
  HOVERED_LABEL_WHITEN,
  SELECTED_LABEL_WHITEN,
} from '../../../../../../data/labels/labelHighlightWhiten';
import { LABEL_TEXT_PX } from '../../../../../../data/labels/labelTextPx';
import { writeUniforms } from '../../../../../../utils/gpu/writeUniforms';
import { cachedBindGroup } from '../../../../resources/cachedBindGroup';
import {
  OCCLUSION_COVERAGE_GROUP_INDEX,
  OCCLUSION_COVERAGE_LAYOUT,
  createOcclusionCoverageBindGroup,
  writeOcclusionDepthFrame,
} from '../../occlusionCoverageGroup';
import { OUTPUT_PROJECTION_KIND_CODE } from '../../data/outputProjectionKindCode';
import { labelGlyphCountOf } from '../../utils/labelGlyphCountOf';
import { LABEL_LAYOUT } from '../layouts/labelLayout';
import { LABEL_OCCLUSION_MASK_LAYOUT } from '../layouts/labelOcclusionMaskLayout';

const RECORD_UNIFORMS = VERTEX.structs.RecordUniforms.uniform;
const UNIFORM_SCRATCH = new Float32Array(RECORD_UNIFORMS.size / 4);

/**
 * Draw the records (leaders first, so the glyphs composite over the line where they meet; the
 * shader collapses the quad of a record without one). `scene` fills group 1 so fragments fade
 * behind the foreground bodies, through the pipeline pair of its kind; without it the draw is
 * plain, a valid draw and not an occlusion draw with group 1 unbound.
 */
export function drawLabels(
  pass: GPURenderPassEncoder,
  labels: Ready<LabelDef>,
  records: LabelRecords,
  view: LabelRecordView,
  scene?: OverlaySceneOcclusion,
): void {
  if (records.count === 0) return;
  const { device, pipelines, resources } = labels;
  const { projection } = view;

  writeUniforms(RECORD_UNIFORMS, UNIFORM_SCRATCH, {
    out: { ...projection, kind: OUTPUT_PROJECTION_KIND_CODE[projection.kind] },
    hoveredPick: view.hoveredPick ?? 0,
    selectedPick: view.selectedPick ?? 0,
    minTextPx: LABEL_TEXT_PX.min * projection.pxScale,
    maxTextPx: LABEL_TEXT_PX.max * projection.pxScale,
    emRetune: LABEL_EM_PX_RETUNE,
    hoveredWhiten: HOVERED_LABEL_WHITEN,
    selectedWhiten: SELECTED_LABEL_WHITEN,
  });
  device.queue.writeBuffer(resources.uniforms, 0, UNIFORM_SCRATCH);

  let leaders = pipelines.plainLeaders;
  let glyphs = pipelines.plainGlyphs;
  if (scene?.kind === 'mask') {
    // Rebuilt per draw, as the coverage group is: `reconcile()` replaces the view.
    pass.setBindGroup(
      OCCLUSION_COVERAGE_GROUP_INDEX,
      device.createBindGroup({
        label: 'label-occlusion-mask-bg',
        layout: bindGroupLayout(device, LABEL_OCCLUSION_MASK_LAYOUT),
        entries: [{ binding: 0, resource: scene.maskView }],
      }),
    );
    leaders = pipelines.maskLeaders;
    glyphs = pipelines.maskGlyphs;
  } else if (scene) {
    writeOcclusionDepthFrame(device, resources.depthFrame, scene.frame, projection.sizePx);
    pass.setBindGroup(
      OCCLUSION_COVERAGE_GROUP_INDEX,
      createOcclusionCoverageBindGroup(
        device,
        bindGroupLayout(device, OCCLUSION_COVERAGE_LAYOUT),
        scene,
        resources.depthFrame,
      ),
    );
    leaders = pipelines.occludeLeaders;
    glyphs = pipelines.occludeGlyphs;
  }

  pass.setPipeline(leaders);
  pass.setBindGroup(
    0,
    cachedBindGroup(resources.uniforms, () =>
      device.createBindGroup({
        label: 'label-bg',
        layout: bindGroupLayout(device, LABEL_LAYOUT),
        entries: [
          { binding: 0, resource: { buffer: resources.uniforms } },
          { binding: 1, resource: { buffer: resources.records } },
          { binding: 2, resource: resources.atlas.createView({ dimension: '2d-array' }) },
          { binding: 3, resource: resources.sampler },
          { binding: 4, resource: { buffer: resources.styles } },
        ],
      }),
    ),
  );
  pass.setVertexBuffer(0, resources.corners);
  pass.draw(4, records.count, 0, 0);

  const glyphCount = labelGlyphCountOf(records);
  if (glyphCount === 0) return;
  pass.setPipeline(glyphs);
  pass.setVertexBuffer(1, resources.glyphs);
  pass.draw(4, glyphCount, 0, 0);
}
