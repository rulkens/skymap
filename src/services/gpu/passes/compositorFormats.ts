/**
 * compositorFormats — the colour formats a composite or copy step can draw into:
 * the swap format plus every render-target row's format, from the same composed
 * table `renderTargets` allocates. The occlusion mask is excluded: 32-bit float
 * targets cannot blend, no step composites into one, and a blended pipeline for
 * it would fail validation.
 */

import type { RenderTargetSpec } from '../../../@types/engine/frame/RenderTargetSpec';
import { OCCLUSION_MASK_FORMAT } from '../../../data/renderTargetFormats';
import { composeRenderTargetRows } from '../../engine/layer/composeRenderTargetRows';

export function compositorFormats(
  swapFormat: GPUTextureFormat,
  layerTargets: readonly (readonly RenderTargetSpec[])[],
): readonly GPUTextureFormat[] {
  const formats = composeRenderTargetRows(swapFormat, layerTargets).map((row) => row.format);
  return [...new Set(formats)].filter((format) => format !== OCCLUSION_MASK_FORMAT);
}
