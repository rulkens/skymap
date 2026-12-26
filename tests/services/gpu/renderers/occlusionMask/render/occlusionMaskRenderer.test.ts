import { fake } from '../../../../../helpers/fake';
/**
 * occlusionMaskRenderer against the fake GPUDevice; importing it links
 * `occlusionMask/vertex.wesl` and `fragment.wesl` (and through it `lib/sceneDepth.wesl`).
 */

import { describe, expect, it } from 'vitest';
import { fakeGpuDevice } from '../../../../../helpers/gpu/fakeGpuDevice';
import { compiled } from '../../../../../helpers/gpu/trivialPipelineSpec';
import type { SampledDepthSceneOcclusion } from '../../../../../../src/@types/rendering/SampledDepthSceneOcclusion';
import {
  OCCLUSION_COVERAGE_GROUP_INDEX,
  OCCLUSION_COVERAGE_LAYOUT,
} from '../../../../../../src/services/gpu/renderers/labels/occlusionCoverageGroup';
import { drawOcclusionMask } from '../../../../../../src/services/gpu/renderers/occlusionMask/render/draw/drawOcclusionMask';
import { ready } from '../../../../../../src/services/gpu/ready';
import { createOcclusionMaskRenderer } from '../../../../../../src/services/gpu/renderers/occlusionMask/render/occlusionMaskRenderer';

describe('createOcclusionMaskRenderer', () => {
  it('binds the overlay joint at the group the shader declares it in', async () => {
    const device = fakeGpuDevice();
    const renderer = createOcclusionMaskRenderer(device, { targetFormat: 'rg32float' });
    await compiled(device, ...Object.values(renderer.pipelines));
    const scene = fake<SampledDepthSceneOcclusion>({
      kind: 'sampled-depth',
      colorView: {},
      depthView: {},
      frame: null,
    });
    const pass = device.createCommandEncoder().beginRenderPass({} as GPURenderPassDescriptor);
    drawOcclusionMask(pass, ready(device, renderer)!, scene, [640, 480]);

    expect(Array.from(device.calls.createPipelineLayout[0]!.bindGroupLayouts)).toHaveLength(
      OCCLUSION_COVERAGE_GROUP_INDEX + 1,
    );
    const joint = device.calls.createBindGroup.find(
      (d) => d.label === OCCLUSION_COVERAGE_LAYOUT.label,
    )!;
    const commands = device.calls.passes[0]!.commands;
    expect(
      commands.find(
        (c) => c.method === 'setBindGroup' && c.args[0] === OCCLUSION_COVERAGE_GROUP_INDEX,
      ),
    ).toBeDefined();
    expect(Array.from(joint.entries).map((e) => e.resource)).toEqual([
      scene.colorView,
      scene.depthView,
      expect.objectContaining({ buffer: expect.anything() }),
    ]);
    expect(commands.some((c) => c.method === 'draw' && c.args[0] === 3)).toBe(true);
  });
});
