/** labelPipeline: one occlusion variant's glyph quads or leader quads, same modules and layout, a premultiplied-OVER UI overlay (no depth). */

import type { RenderPipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { LabelPipelineOptions } from '../../@types/LabelPipelineOptions';
import VERTEX from '../../../../shaders/labels/vertex.wesl?static';
import VERTEX_OCCLUDE from '../../../../shaders/labels/vertexOcclude.wesl?static';
import FRAGMENT from '../../../../shaders/labels/fragment.wesl?static';
import FRAGMENT_OCCLUDE from '../../../../shaders/labels/fragmentOcclude.wesl?static';
import VERTEX_OCCLUDE_MASK from '../../../../shaders/labels/vertexOccludeMask.wesl?static';
import FRAGMENT_OCCLUDE_MASK from '../../../../shaders/labels/fragmentOccludeMask.wesl?static';
import { PREMULTIPLIED_OVER_BLEND } from '../../../../lib/blendStates';
import { LABEL_LEADER_VERTEX_LAYOUT } from '../layouts/labelLeaderVertexLayout';
import { OCCLUSION_COVERAGE_LAYOUT } from '../../occlusionCoverageGroup';
import { LABEL_GLYPH_VERTEX_LAYOUT } from '../layouts/labelGlyphVertexLayout';
import { LABEL_LAYOUT } from '../layouts/labelLayout';
import { LABEL_OCCLUSION_MASK_LAYOUT } from '../layouts/labelOcclusionMaskLayout';

const VARIANTS = {
  plain: {
    label: 'label-pipeline',
    layout: [LABEL_LAYOUT],
    vertex: { module: VERTEX, glyphs: 'vs', leaders: 'vsLeader' },
    fragment: { module: FRAGMENT, glyphs: 'fs', leaders: 'fsLeader' },
  },
  occlude: {
    label: 'label-pipeline-occlude',
    layout: [LABEL_LAYOUT, OCCLUSION_COVERAGE_LAYOUT],
    vertex: { module: VERTEX_OCCLUDE, glyphs: 'vsOcclude', leaders: 'vsLeaderOcclude' },
    fragment: { module: FRAGMENT_OCCLUDE, glyphs: 'fs', leaders: 'fsLeaderOcclude' },
  },
  mask: {
    label: 'label-pipeline-occlude-mask',
    layout: [LABEL_LAYOUT, LABEL_OCCLUSION_MASK_LAYOUT],
    vertex: {
      module: VERTEX_OCCLUDE_MASK,
      glyphs: 'vsOccludeMask',
      leaders: 'vsLeaderOccludeMask',
    },
    fragment: { module: FRAGMENT_OCCLUDE_MASK, glyphs: 'fs', leaders: 'fsLeaderOccludeMask' },
  },
} as const;

export function labelPipeline(opts: LabelPipelineOptions): RenderPipelineSpec {
  const v = VARIANTS[opts.variant];
  return {
    label: `${v.label}-${opts.entry}`,
    layout: v.layout,
    vertex: {
      module: v.vertex.module,
      entryPoint: v.vertex[opts.entry],
      buffers: opts.entry === 'glyphs' ? LABEL_GLYPH_VERTEX_LAYOUT : LABEL_LEADER_VERTEX_LAYOUT,
    },
    fragment: {
      module: v.fragment.module,
      entryPoint: v.fragment[opts.entry],
      targets: [{ format: opts.targetFormat, blend: PREMULTIPLIED_OVER_BLEND }],
    },
    primitive: { topology: 'triangle-strip' },
  };
}
