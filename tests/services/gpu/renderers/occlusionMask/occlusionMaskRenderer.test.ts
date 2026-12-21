/**
 * occlusionMaskRenderer against the fake GPUDevice; importing it links
 * `occlusionMask/vertex.wesl` and `fragment.wesl` (and through it `lib/sceneDepth.wesl`).
 */

import { describe, expect, it } from 'vitest';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';
import type { SampledDepthSceneOcclusion } from '../../../../../src/@types/rendering/SampledDepthSceneOcclusion';
import { OCCLUSION_COVERAGE_GROUP_INDEX } from '../../../../../src/services/gpu/renderers/labels/occlusionCoverageGroup';
import { createOcclusionMaskRenderer } from '../../../../../src/services/gpu/renderers/occlusionMask/occlusionMaskRenderer';

describe('createOcclusionMaskRenderer', () => {
  it('binds the overlay joint at the group the shader declares it in', async () => {
    const device = fakeGpuDevice();
    const renderer = createOcclusionMaskRenderer({ device, targetFormat: 'rg32float' });
    await compiled(device, ...renderer.pipelineSpecs());
    const scene = {
      kind: 'sampled-depth',
      colorView: { id: 'color' },
      depthView: { id: 'depth' },
      frame: null,
    } as unknown as SampledDepthSceneOcclusion;
    const pass = device.createCommandEncoder().beginRenderPass({} as GPURenderPassDescriptor);
    renderer.draw(pass, scene, [640, 480]);

    expect(Array.from(device.calls.createPipelineLayout[0]!.bindGroupLayouts)).toHaveLength(
      OCCLUSION_COVERAGE_GROUP_INDEX + 1,
    );
    const joint = device.calls.createBindGroup.at(-1)!;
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
