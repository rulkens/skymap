/**
 * bodyGlintRenderer construction + structural tests.
 *
 * Vitest runs in Node without a WebGPU surface, so every `create*` call the
 * renderer issues at construction returns a plausibly-shaped stand-in (mirrors
 * `starPointRenderer.test.ts`). These pin the `Renderer` contract, the `draw`
 * method surface, the batch-in-draw behaviour (count clamped to the cap, a
 * zero-count draw a no-op), the additive-depthless pipeline profile (the
 * load-bearing difference from the sphere-body drawRenderers: additive blend on the
 * caller's `targetFormat` and NO `depthStencil`, because the hdr target has no
 * depth attachment), and the 7-float / 28-byte instance stride + offsets (the
 * vertex-stride keep-rule — a byte-layout drift here silently reads garbage).
 */

import { describe, it, expect } from 'vitest';
import { fakeGpuDevice, type FakePass } from '../../../../helpers/gpu/fakeGpuDevice';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';
import {
  createBodyGlintRenderer,
  MAX_GLINTS,
} from '../../../../../src/services/gpu/renderers/bodies/bodyGlintRenderer';
import { BODY_GLINT_INSTANCE_FLOATS as INSTANCE_FLOATS } from '../../../../../src/data/rendering/bodyGlintInstanceFloats';

function newPass(device: ReturnType<typeof fakeGpuDevice>) {
  const pass = device.createCommandEncoder().beginRenderPass({} as GPURenderPassDescriptor);
  return { pass, record: device.calls.passes.at(-1)! };
}

const drawArgs = (record: FakePass) =>
  record.commands.filter((c) => c.method === 'draw').map((c) => c.args);

// One packed instance record (position + color + brightness) per glint.
function batch(count: number): Float32Array {
  return new Float32Array(count * INSTANCE_FLOATS);
}

describe('createBodyGlintRenderer', () => {
  it('draws 6×count, clamps count to the cap, and no-ops a zero-count batch', async () => {
    const device = fakeGpuDevice();
    const renderer = createBodyGlintRenderer(device, 'rgba16float');
    await compiled(device, ...renderer.pipelineSpecs);

    // Zero count — nothing packed, nothing drawn.
    const empty = newPass(device);
    renderer.draw(empty.pass, batch(0), 0, new Float32Array(16), [1920, 1080], 1000);
    expect(drawArgs(empty.record)).toEqual([]);

    // Two glints — one instanced draw of 6 vertices × 2 instances.
    const two = newPass(device);
    renderer.draw(two.pass, batch(2), 2, new Float32Array(16), [1920, 1080], 1000);
    expect(drawArgs(two.record)).toEqual([[6, 2]]);

    // Over-count — clamped to MAX_GLINTS rather than running off the buffer.
    const over = newPass(device);
    renderer.draw(
      over.pass,
      batch(MAX_GLINTS + 10),
      MAX_GLINTS + 10,
      new Float32Array(16),
      [1920, 1080],
      1000,
    );
    expect(drawArgs(over.record)).toEqual([[6, MAX_GLINTS]]);
  });

  it('bakes the additive depthless profile — targetFormat + one/one blend, no depthStencil', async () => {
    const device = fakeGpuDevice();
    await compiled(device, ...createBodyGlintRenderer(device, 'rgba16float').pipelineSpecs);
    expect(device.calls.createRenderPipelineAsync).toHaveLength(1);
    const desc = device.calls.createRenderPipelineAsync[0]!;
    const target = Array.from(desc.fragment!.targets!)[0]!;
    expect(target!.format).toBe('rgba16float');
    expect(target!.blend).toMatchObject({
      color: { srcFactor: 'one', dstFactor: 'one', operation: 'add' },
      alpha: { srcFactor: 'one', dstFactor: 'one', operation: 'add' },
    });
    // The hdr target is depthless — a depthStencil state would validate-error
    // against a pass with no depth attachment.
    expect(desc.depthStencil).toBeUndefined();
  });

  it('instance layout stays byte-exact with bodyGlint/vertex.wesl — stride 28, offsets 0/12/24', async () => {
    const device = fakeGpuDevice();
    await compiled(device, ...createBodyGlintRenderer(device, 'rgba16float').pipelineSpecs);
    const buffers = Array.from(device.calls.createRenderPipelineAsync[0]!.vertex.buffers!);
    expect(buffers).toHaveLength(1);
    const layout = buffers[0]!;
    expect(layout!.arrayStride).toBe(INSTANCE_FLOATS * 4);
    expect(layout!.arrayStride).toBe(28);
    expect(layout!.stepMode).toBe('instance');
    expect(Array.from(layout!.attributes)).toEqual([
      { shaderLocation: 0, offset: 0, format: 'float32x3' },
      { shaderLocation: 1, offset: 12, format: 'float32x3' },
      { shaderLocation: 2, offset: 24, format: 'float32' },
    ]);
  });
});
