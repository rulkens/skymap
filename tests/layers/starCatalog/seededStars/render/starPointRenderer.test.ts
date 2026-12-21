/**
 * starPointRenderer construction + structural tests.
 *
 * Vitest runs in Node without a WebGPU surface, so the renderer is built on
 * `fakeGpuDevice()`. These tests pin the `Renderer`
 * contract, the `setStars` / `draw` method surface, the late-binding
 * behaviour (draw is a no-op until stars land, and again after an empty
 * upload), and the additive-depthless pipeline profile — the load-bearing
 * difference from the sphere-body drawRenderers: additive blend on the caller's
 * `targetFormat` and NO `depthStencil` state, because the hdr target has no
 * depth attachment.
 */

import { describe, it, expect } from 'vitest';
import { createStarPointRenderer } from '../../../../../src/layers/starCatalog/seededStars/render/starPointRenderer';
import type { PositionedStar } from '../../../../../src/layers/starCatalog/seededStars/@types/PositionedStar';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { asSceneBodyId } from '../../../../../src/utils/scene/asSceneBodyId';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';

/** A fresh pass plus the commands recorded on it. */
function newPass(device: ReturnType<typeof fakeGpuDevice>) {
  const pass = device.createCommandEncoder().beginRenderPass({} as GPURenderPassDescriptor);
  const { commands } = device.calls.passes.at(-1)!;
  return { pass, draws: () => commands.filter((c) => c.method === 'draw') };
}

const SUN: PositionedStar = {
  id: asSceneBodyId('sun'),
  label: 'Sun',
  positionMpc: [0, 0, 0],
  absMag: 4.83,
  color: [1, 0.95, 0.85],
  surface: { datumRadiusM: 695700000, reliefM: [0, 0] },
  resolvePx: 4,
  source: 'sun',
  seedIndex: 0,
};

const SIRIUS: PositionedStar = {
  id: asSceneBodyId('sirius'),
  label: 'Sirius',
  positionMpc: [1.6e-6, 2.1e-6, -0.4e-6],
  absMag: 1.43,
  color: [0.75, 0.85, 1],
  surface: { datumRadiusM: 1189600000, reliefM: [0, 0] },
  resolvePx: 4,
  source: 'famousStar',
  seedIndex: 6,
};

describe('createStarPointRenderer', () => {
  const DRAW_OPTS = { sizePx: 2.5, brightness: 1, pxPerRad: 935, viewSlot: 0 };

  it('draw is a no-op before setStars, draws 6×N after, and clears on empty upload', async () => {
    const device = fakeGpuDevice();
    const renderer = await createStarPointRenderer(device, 'rgba16float');
    await compiled(device, ...renderer.pipelineSpecs);

    // Late binding: nothing uploaded yet — no draw call recorded.
    const before = newPass(device);
    expect(() =>
      renderer.draw(before.pass, new Float32Array(16), [1920, 1080], DRAW_OPTS),
    ).not.toThrow();
    expect(before.draws()).toHaveLength(0);

    // Two stars uploaded — one instanced draw of 6 vertices × 2 instances.
    renderer.setStars([SUN, SIRIUS], 0);
    const after = newPass(device);
    renderer.draw(after.pass, new Float32Array(16), [1920, 1080], DRAW_OPTS);
    expect(after.draws().map((c) => c.args)).toEqual([[6, 2]]);

    // Empty upload clears the renderer back to the no-op state.
    renderer.setStars([], 0);
    const cleared = newPass(device);
    renderer.draw(cleared.pass, new Float32Array(16), [1920, 1080], DRAW_OPTS);
    expect(cleared.draws()).toHaveLength(0);
  });

  it('writes sizePx / brightness / pxPerRad into the uniform tail at floats 20..22, buffer sized 96', async () => {
    const device = fakeGpuDevice();
    const renderer = await createStarPointRenderer(device, 'rgba16float');
    await compiled(device, ...renderer.pipelineSpecs);

    // The StarPointUniforms buffer is the CameraUniforms prefix (80 B) plus the
    // sizePx / brightness tail rounded to 96 B — must match starPoints/io.wesl.
    // One physical buffer per view slot (Task 13b); slot 0's is checked here.
    const uniformCreate = device.calls.createBuffer.find(
      (desc) => desc.label === 'star-points-uniform-slot0',
    );
    expect(uniformCreate!.size).toBe(96);

    renderer.setStars([SUN, SIRIUS], 0);
    renderer.draw(newPass(device).pass, new Float32Array(16), [1920, 1080], {
      sizePx: 3.5,
      brightness: 42,
      pxPerRad: 777,
      viewSlot: 0,
    });

    const uniformWrite = device.calls.writeBuffer.find(
      (w) => (w.buffer as { label?: string }).label === 'star-points-uniform-slot0',
    );
    const scratch = uniformWrite!.data as Float32Array;
    // sizePx at float 20 (byte 80), brightness at float 21 (byte 84); the pad
    // floats 22..23 stay zero.
    expect(scratch[20]).toBe(3.5);
    expect(scratch[21]).toBe(42);
    expect(scratch[22]).toBe(777);
    expect(scratch[23]).toBe(0);
  });

  it('reuses the instance buffer across same-length setStars — one createBuffer, one writeBuffer per upload', async () => {
    const device = fakeGpuDevice();
    const renderer = await createStarPointRenderer(device, 'rgba16float');
    await compiled(device, ...renderer.pipelineSpecs);

    const instanceCreates = () =>
      device.calls.createBuffer.filter((d) => d.label === 'star-points-instance-buffer-slot0')
        .length;
    const instanceUploads = () =>
      device.calls.writeBuffer.filter(
        (w) => (w.buffer as { label?: string }).label === 'star-points-instance-buffer-slot0',
      ).length;

    // Per-frame `starPointsPass.draw` re-hands camera-relative anchors each
    // frame, so `setStars` fires every frame with the same star count. That
    // must NOT churn a fresh GPU buffer per call: allocate once, re-upload.
    renderer.setStars([SUN, SIRIUS], 0);
    renderer.setStars([SUN, SIRIUS], 0);

    expect(instanceCreates()).toBe(1);
    expect(instanceUploads()).toBe(2);
  });

  it('viewSlot — two draw() calls with different viewSlot land their camera uniform in different buffers', async () => {
    const device = fakeGpuDevice();
    const renderer = await createStarPointRenderer(device, 'rgba16float');
    await compiled(device, ...renderer.pipelineSpecs);

    // Two "faces" of a capture sweep, each with its own star set and camera,
    // both drawn before the frame's single submit — the writeBuffer/submit
    // race `viewSlot` exists to close (docs/RENDERER.md landmine #1).
    renderer.setStars([SUN], 1);
    renderer.setStars([SIRIUS], 2);
    renderer.draw(newPass(device).pass, new Float32Array(16), [256, 256], {
      sizePx: 2.5,
      brightness: 1,
      pxPerRad: 222,
      viewSlot: 1,
    });
    renderer.draw(newPass(device).pass, new Float32Array(16), [256, 256], {
      sizePx: 2.5,
      brightness: 1,
      pxPerRad: 222,
      viewSlot: 2,
    });

    const uniformWriteTo = (label: string) =>
      device.calls.writeBuffer.find((w) => (w.buffer as { label?: string }).label === label);
    const uniformSlot1 = uniformWriteTo('star-points-uniform-slot1');
    const uniformSlot2 = uniformWriteTo('star-points-uniform-slot2');
    // Distinct GPU buffer objects — slot 2's write never touched slot 1's.
    expect(uniformSlot1!.buffer).not.toBe(uniformSlot2!.buffer);

    const instanceLabels = device.calls.createBuffer.map((d) => d.label);
    expect(instanceLabels).toContain('star-points-instance-buffer-slot1');
    expect(instanceLabels).toContain('star-points-instance-buffer-slot2');
  });

  it('bakes the additive depthless profile — targetFormat + one/one blend, no depthStencil', async () => {
    const device = fakeGpuDevice();
    const built = await createStarPointRenderer(device, 'rgba16float');
    await compiled(device, ...built.pipelineSpecs);
    const renderPipelines = device.calls.createRenderPipelineAsync;
    expect(renderPipelines).toHaveLength(1);
    const desc = renderPipelines[0]!;
    const target = Array.from(desc.fragment!.targets!)[0]!;
    expect(target!.format).toBe('rgba16float');
    expect(target!.blend).toMatchObject({
      color: { srcFactor: 'one', dstFactor: 'one', operation: 'add' },
      alpha: { srcFactor: 'one', dstFactor: 'one', operation: 'add' },
    });
    // The hdr target is depthless — declaring a depthStencil state would be
    // a validation error against a pass with no depth attachment.
    expect(desc.depthStencil).toBeUndefined();
  });

  it('instance layout stays byte-exact with starPoints/vertex.wesl — stride 28, offsets 0/12/24', async () => {
    const device = fakeGpuDevice();
    const built = await createStarPointRenderer(device, 'rgba16float');
    await compiled(device, ...built.pipelineSpecs);
    const buffers = Array.from(device.calls.createRenderPipelineAsync[0]!.vertex.buffers!);
    expect(buffers).toHaveLength(1);
    const layout = buffers[0]!;
    expect(layout!.arrayStride).toBe(28);
    expect(layout!.stepMode).toBe('instance');
    expect(Array.from(layout!.attributes)).toEqual([
      { shaderLocation: 0, offset: 0, format: 'float32x3' },
      { shaderLocation: 1, offset: 12, format: 'float32x3' },
      { shaderLocation: 2, offset: 24, format: 'float32' },
    ]);
  });
});
