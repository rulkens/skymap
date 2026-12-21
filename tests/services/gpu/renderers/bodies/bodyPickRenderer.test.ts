/**
 * bodyPickRenderer: every sphere and point call of one submit takes its own slot of bytes (a shared
 * one would have every recorded draw read the LAST call's bytes, the "planets have no picking" bug),
 * and only `beginBodyPickSubmit` resets the slots, never a new pass.
 */

import { describe, expect, it } from 'vitest';
import type { Vec2 } from '../../../../../packages/shared/src/@types/math/Vec2';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { BodyGlintPick } from '../../../../../src/@types/rendering/bodyPickRenderer/BodyGlintPick';
import type { BodyPointPick } from '../../../../../src/@types/rendering/bodyPickRenderer/BodyPointPick';
import { ready } from '../../../../../src/services/gpu/ready';
import { BODY_PICK_MAX_SPHERE_DRAWS } from '../../../../../src/services/gpu/renderers/bodies/data/bodyPickMaxSphereDraws';
import { BODY_PICK_INITIAL_POINTS } from '../../../../../src/services/gpu/renderers/bodies/data/bodyPickInitialPoints';
import { BODY_PICK_POINT_STRIDE } from '../../../../../src/services/gpu/renderers/bodies/data/bodyPickPointStride';
import { BODY_PICK_SLOT_STRIDE } from '../../../../../src/services/gpu/renderers/bodies/data/bodyPickSlotStride';
import { drawBodyPickPoints } from '../../../../../src/services/gpu/renderers/bodies/render/draw/drawBodyPickPoints';
import { drawBodyPickSphere } from '../../../../../src/services/gpu/renderers/bodies/render/draw/drawBodyPickSphere';
import { beginBodyPickSubmit } from '../../../../../src/services/gpu/renderers/bodies/render/beginBodyPickSubmit';
import { createBodyPickRenderer } from '../../../../../src/services/gpu/renderers/bodies/render/bodyPickRenderer';
import { commandsNamed } from '../../../../helpers/gpu/fakePass';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';

async function build() {
  const device = fakeGpuDevice();
  const renderer = createBodyPickRenderer(device, false);
  await compiled(device, ...Object.values(renderer.specs));
  const pick = ready(device, renderer)!;
  const newPass = () => {
    const pass = device.createCommandEncoder().beginRenderPass({} as GPURenderPassDescriptor);
    const commands = device.calls.passes.at(-1)!.commands;
    return { pass, argsOf: (method: string) => commandsNamed(commands, method).map((c) => c.args) };
  };
  return { renderer, pick, newPass };
}

const pt = (packedId: number, x: number): BodyPointPick => ({
  posRelCamMpc: [x, 0, 0] as Vec3,
  packedId,
});
const gpt = (packedId: number, bandClass: number): BodyGlintPick => ({
  posRelCamMpc: [0, 0, 0] as Vec3,
  packedId,
  bandClass,
});
const VIEWPORT: Vec2 = [1920, 1080];
const points = (list: BodyPointPick[]) => ({
  vp: new Float32Array(16),
  viewportPx: VIEWPORT,
  pxPerRad: 1000,
  points: list,
});
const sphere = (packedId: number) => ({
  mvp: new Float32Array(16),
  camPosLocal: [0, 0, 0] as Vec3,
  packedId,
});

describe('drawBodyPickPoints', () => {
  it('gives two same-submit callers their own instance buffer and bind group', async () => {
    const { pick, newPass } = await build();
    const { pass, argsOf } = newPass();
    drawBodyPickPoints(pass, pick, points([pt(1, 0)]));
    drawBodyPickPoints(pass, pick, points([pt(2, 0)]));
    const [a, b] = argsOf('setVertexBuffer');
    expect(a![1]).not.toBe(b![1]);
    const [ga, gb] = argsOf('setBindGroup');
    expect(ga![1]).not.toBe(gb![1]);
  });

  it('writes every point of a batch past the initial capacity, and every call past four', async () => {
    const { pick, newPass } = await build();
    const { device } = pick;
    const { pass, argsOf } = newPass();
    const big = BODY_PICK_INITIAL_POINTS + 476;
    drawBodyPickPoints(pass, pick, points(Array.from({ length: big }, (_, i) => pt(i + 1, i))));
    for (let call = 0; call < 5; call++) drawBodyPickPoints(pass, pick, points([pt(9, call)]));
    expect(argsOf('draw').map((a) => a[1])).toEqual([big, 1, 1, 1, 1, 1]);
    const writes = (device as unknown as ReturnType<typeof fakeGpuDevice>).calls.writeBuffer;
    const instanceWrites = writes.filter((w) => w.data instanceof ArrayBuffer);
    expect(instanceWrites[0]!.size).toBe(big * BODY_PICK_POINT_STRIDE);
    // The last point of the big batch landed in the staging bytes the buffer was written from.
    const last = new Uint32Array(instanceWrites[0]!.data as ArrayBuffer)[(big - 1) * 4 + 3];
    expect(last).toBe(big);
    expect(argsOf('setVertexBuffer')).toHaveLength(6);
  });

  it('beginBodyPickSubmit hands slot 0 out again', async () => {
    const { renderer, pick, newPass } = await build();
    const { pass, argsOf } = newPass();
    drawBodyPickPoints(pass, pick, points([pt(1, 0)]));
    beginBodyPickSubmit(renderer);
    drawBodyPickPoints(pass, pick, points([pt(2, 0)]));
    const [a, b] = argsOf('setVertexBuffer');
    expect(b![1]).toBe(a![1]);
  });

  it('an empty batch costs no slot and draws nothing', async () => {
    const { pick, newPass } = await build();
    const { pass, argsOf } = newPass();
    drawBodyPickPoints(pass, pick, points([]));
    drawBodyPickPoints(pass, pick, points([pt(1, 0)]));
    expect(argsOf('draw')).toEqual([[6, 1]]);
    expect(argsOf('setVertexBuffer')).toHaveLength(1);
  });

  it('the glint variant draws on its own pipeline with the wider 20-byte records', async () => {
    const { pick, newPass } = await build();
    const { pass, argsOf } = newPass();
    drawBodyPickPoints(pass, pick, points([pt(1, 0)]));
    drawBodyPickPoints(pass, pick, { ...points([]), points: [gpt(2, 1)], variant: 'glint' });
    const [scene, glint] = argsOf('setPipeline');
    expect(glint![0]).not.toBe(scene![0]);
  });
});

describe('drawBodyPickSphere', () => {
  it('walks the dynamic offset one slot per call, across passes, until reset', async () => {
    const { renderer, pick, newPass } = await build();
    const first = newPass();
    drawBodyPickSphere(first.pass, pick, sphere(1));
    drawBodyPickSphere(first.pass, pick, sphere(2));
    const second = newPass();
    drawBodyPickSphere(second.pass, pick, sphere(3));
    expect(first.argsOf('setBindGroup').map((a) => a[2])).toEqual([[0], [BODY_PICK_SLOT_STRIDE]]);
    expect(second.argsOf('setBindGroup').map((a) => a[2])).toEqual([[2 * BODY_PICK_SLOT_STRIDE]]);
    beginBodyPickSubmit(renderer);
    const third = newPass();
    drawBodyPickSphere(third.pass, pick, sphere(4));
    expect(third.argsOf('setBindGroup')[0]![2]).toEqual([0]);
  });

  it('drops draws past the slot count rather than overrun the buffer', async () => {
    const { pick, newPass } = await build();
    const { pass, argsOf } = newPass();
    for (let i = 0; i < BODY_PICK_MAX_SPHERE_DRAWS + 3; i++)
      drawBodyPickSphere(pass, pick, sphere(i));
    expect(argsOf('drawIndexed')).toHaveLength(BODY_PICK_MAX_SPHERE_DRAWS);
  });
});
