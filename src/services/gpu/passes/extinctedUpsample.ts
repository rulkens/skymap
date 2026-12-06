/**
 * extinctedUpsample — `additiveUpsample`'s blit (same vertex stage, low-pass, sampler and additive
 * blend; its header holds the contract) with the dust's full column applied per pixel in
 * `additiveUpsample/extinctedFragment.wesl`. A sibling rather than a flag on that factory, so a
 * glow the dust must not dim can never be handed an extinction group.
 */

import vsCode from '../shaders/additiveUpsample/vertex.wesl?static';
import fsCode from '../shaders/additiveUpsample/extinctedFragment.wesl?static';
import { createShaderModuleWithDevLog } from '../../../../packages/shared/src/services/gpu/shaderCompileLogger';
import { ADDITIVE_BLEND } from '../lib/blendStates';
import type { ExtinctedUpsample } from '../../../@types/rendering/ExtinctedUpsample';

export function createExtinctedUpsample(
  device: GPUDevice,
  hdrFormat: GPUTextureFormat,
  extinctionLayout: GPUBindGroupLayout,
): ExtinctedUpsample {
  const sampler = device.createSampler({
    label: 'extinctedUpsample-sampler',
    magFilter: 'linear',
    minFilter: 'linear',
  });
  const bindGroupLayout = device.createBindGroupLayout({
    label: 'extinctedUpsample-bgl',
    entries: [
      { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
      { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
    ],
  });
  const pipeline = device.createRenderPipeline({
    label: 'extinctedUpsample-pipeline',
    layout: device.createPipelineLayout({
      label: 'extinctedUpsample-pipeline-layout',
      bindGroupLayouts: [bindGroupLayout, extinctionLayout],
    }),
    vertex: {
      module: createShaderModuleWithDevLog(device, vsCode, 'extinctedUpsample.vertex'),
      entryPoint: 'vs',
    },
    fragment: {
      module: createShaderModuleWithDevLog(device, fsCode, 'extinctedUpsample.fragment'),
      entryPoint: 'fs',
      targets: [{ format: hdrFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  });

  return {
    draw(pass, halfResView, extinction) {
      // Per draw: the half-res view is recreated on every renderTargets.reconcile().
      const source = device.createBindGroup({
        label: 'extinctedUpsample-bg',
        layout: bindGroupLayout,
        entries: [
          { binding: 0, resource: halfResView },
          { binding: 1, resource: sampler },
        ],
      });
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, source);
      pass.setBindGroup(1, extinction);
      pass.draw(3, 1, 0, 0);
    },
  };
}
