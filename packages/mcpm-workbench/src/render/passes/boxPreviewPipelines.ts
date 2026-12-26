/** boxPreviewPipelines — the wireframe and glyph pipelines as data; they share both layouts. */
import type { RenderPipelineSpec } from '../../../../shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { bindGroupLayoutOf } from '../../../../shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import boxLinesWgsl from '../../../../../src/services/gpu/shaders/mcpm/boxLines.wesl?static';

export const BOX_PREVIEW_CAMERA_LAYOUT = bindGroupLayoutOf(boxLinesWgsl, 0);
// Both draws share this: the box (box vs) and the glyph segments and gizmo (glyph vs/fs) are
// each reached by only their own entry points, so the layout is the union.
export const BOX_PREVIEW_BOX_LAYOUT = bindGroupLayoutOf(boxLinesWgsl, 1);

const LAYOUT = [BOX_PREVIEW_CAMERA_LAYOUT, BOX_PREVIEW_BOX_LAYOUT];

// OVERLAY_BLEND (premultiplied-over) is this pass's one departure from every other
// layer's additive LAYER_BLEND; see overlayBlend.constant.ts.
export function boxPreviewLinePipeline(
  targetFormat: GPUTextureFormat,
  blend: GPUBlendState,
): RenderPipelineSpec {
  return {
    label: 'mcpm-box-preview',
    layout: LAYOUT,
    vertex: { module: boxLinesWgsl, entryPoint: 'vs' },
    fragment: {
      module: boxLinesWgsl,
      entryPoint: 'fs',
      targets: [{ format: targetFormat, blend }],
    },
    primitive: { topology: 'line-list' },
  };
}

// Triangle quads (vsGlyph expands each GlyphSegment to 2 tris), not the hairline box's
// line-list — pixel-space thickness needs real triangle coverage.
export function boxPreviewGlyphPipeline(
  targetFormat: GPUTextureFormat,
  blend: GPUBlendState,
): RenderPipelineSpec {
  return {
    label: 'mcpm-box-preview-glyphs',
    layout: LAYOUT,
    vertex: { module: boxLinesWgsl, entryPoint: 'vsGlyph' },
    fragment: {
      module: boxLinesWgsl,
      entryPoint: 'fsGlyph',
      targets: [{ format: targetFormat, blend }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
