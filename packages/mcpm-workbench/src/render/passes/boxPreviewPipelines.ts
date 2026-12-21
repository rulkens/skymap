/** boxPreviewPipelines — the wireframe and glyph pipelines as data; they share both layouts. */
import type { RenderPipelineSpec } from '../../../../shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { bindGroupLayoutSpec } from '../../../../shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../shared/src/services/gpu/pipelines/bufferEntry';
import boxLinesWgsl from '../../../../../src/services/gpu/shaders/mcpm/boxLines.wesl?static';

export const BOX_PREVIEW_CAMERA_LAYOUT = bindGroupLayoutSpec('mcpm-box-preview-camera-layout', [
  bufferEntry(0, GPUShaderStage.VERTEX, 'uniform'),
]);
// Both draws share this: binding 0 (box vs) and bindings 1-2 (glyph vs/fs) each read only the
// subset their own entry point needs — one bind group serves both pipelines.
export const BOX_PREVIEW_BOX_LAYOUT = bindGroupLayoutSpec('mcpm-box-preview-box-layout', [
  bufferEntry(0, GPUShaderStage.VERTEX, 'uniform'),
  bufferEntry(1, GPUShaderStage.VERTEX, 'read-only-storage'),
  bufferEntry(2, GPUShaderStage.FRAGMENT, 'uniform'),
]);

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
