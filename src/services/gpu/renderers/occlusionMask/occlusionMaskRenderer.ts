/**
 * occlusionMaskRenderer — a covering triangle that turns the overlay joint
 * (`occlusionCoverageGroup`, the shader's group(1)) into one (coverage, distance km)
 * texel per pixel (`shaders/occlusionMask`). Group 0 is empty: the shader owns no
 * bindings of its own. The depth frame is a uniform written per draw, which is safe
 * only because each view that draws this has its own submit (`renderFrame`).
 */

import type { OcclusionMaskRenderer } from '../../../../@types/rendering/OcclusionMaskRenderer';
import type { LegacyRenderer } from '../../../../@types/rendering/LegacyRenderer';
import { bindGroupLayout } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { pipeline } from '../../../../../packages/shared/src/services/gpu/pipelines/pipeline';
import {
  OCCLUSION_COVERAGE_GROUP_INDEX,
  OCCLUSION_COVERAGE_LAYOUT,
  createOcclusionCoverageBindGroup,
  createOcclusionDepthFrameBuffer,
  writeOcclusionDepthFrame,
} from '../labels/occlusionCoverageGroup';
import {
  OCCLUSION_MASK_EMPTY_LAYOUT,
  occlusionMaskPipeline,
} from './occlusionMaskRendererPipelines';

export function createOcclusionMaskRenderer(init: {
  readonly device: GPUDevice;
  readonly targetFormat: GPUTextureFormat;
}): OcclusionMaskRenderer {
  const { device, targetFormat } = init;

  // A pipeline layout's every group must be bound, the empty one included.
  const emptyGroup = device.createBindGroup({
    label: 'occlusionMask-bg',
    layout: bindGroupLayout(device, OCCLUSION_MASK_EMPTY_LAYOUT),
    entries: [],
  });
  const coverageLayout = bindGroupLayout(device, OCCLUSION_COVERAGE_LAYOUT);
  const depthFrameBuffer = createOcclusionDepthFrameBuffer(device, 'occlusionMask-depth-frame');

  const spec = occlusionMaskPipeline(targetFormat);

  const draw: OcclusionMaskRenderer['draw'] = (pass, scene, viewportPx) => {
    writeOcclusionDepthFrame(device, depthFrameBuffer, scene.frame, viewportPx);
    pass.setPipeline(pipeline(device, spec));
    pass.setBindGroup(0, emptyGroup);
    // Rebuilt per draw: `reconcile()` replaces the views it wraps.
    pass.setBindGroup(
      OCCLUSION_COVERAGE_GROUP_INDEX,
      createOcclusionCoverageBindGroup(device, coverageLayout, scene, depthFrameBuffer),
    );
    pass.draw(3);
  };

  function destroy(): void {
    depthFrameBuffer.destroy();
  }

  const renderer: OcclusionMaskRenderer = {
    label: 'occlusionMaskRenderer',
    draw,
    pipelineSpecs: [spec],
    destroy,
  };
  renderer satisfies LegacyRenderer;
  return renderer;
}
