/**
 * drawStarPoints against the fake device: an empty set draws nothing, N stars draw 6 x N, and two
 * view slots write disjoint blocks (a sky-capture sweep records several draws before one submit).
 */

import { describe, it, expect } from 'vitest';
import { createStarPointRenderer } from '../../../../../src/layers/starCatalog/seededStars/render/starPointRenderer';
import { drawStarPoints } from '../../../../../src/layers/starCatalog/seededStars/render/draw/drawStarPoints';
import { STAR_POINT_CAPACITY } from '../../../../../src/layers/starCatalog/seededStars/data/starPointCapacity.constants';
import type { PositionedStar } from '../../../../../src/layers/starCatalog/seededStars/@types/PositionedStar';
import type { StarPointDef } from '../../../../../src/layers/starCatalog/seededStars/@types/StarPointDef';
import type { Ready } from '../../../../../src/@types/rendering/Ready';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { asSceneBodyId } from '../../../../../src/utils/scene/asSceneBodyId';

function newPass(device: ReturnType<typeof fakeGpuDevice>) {
  const pass = device.createCommandEncoder().beginRenderPass({} as GPURenderPassDescriptor);
  const { commands } = device.calls.passes.at(-1)!;
  return { pass, draws: () => commands.filter((c) => c.method === 'draw') };
}

function readyRenderer(device: GPUDevice): Ready<StarPointDef> {
  const renderer = createStarPointRenderer(device, { targetFormat: 'rgba16float' });
  return {
    ...renderer,
    pipelines: {
      extincted: { label: 'extincted' } as unknown as GPURenderPipeline,
      plain: { label: 'plain' } as unknown as GPURenderPipeline,
    },
  } as Ready<StarPointDef>;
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

describe('drawStarPoints', () => {
  const frame = (viewSlot: number) => ({
    viewProj: new Float32Array(16),
    viewportPx: [1920, 1080] as [number, number],
    sizePx: 2.5,
    brightness: 1,
    pxPerRad: 935,
    viewSlot,
    extinction: null,
  });

  it('draws nothing for an empty set and 6 x N for N stars', () => {
    const device = fakeGpuDevice();
    const points = readyRenderer(device);

    const empty = newPass(device);
    drawStarPoints(empty.pass, points, [], frame(0));
    expect(empty.draws()).toHaveLength(0);

    const two = newPass(device);
    drawStarPoints(two.pass, points, [SUN, SIRIUS], frame(0));
    expect(two.draws().map((c) => c.args)).toEqual([[6, 2]]);
  });

  it('writes each view slot its own block of the instance and uniform buffers', () => {
    const device = fakeGpuDevice();
    const points = readyRenderer(device);
    drawStarPoints(newPass(device).pass, points, [SUN], frame(0));
    drawStarPoints(newPass(device).pass, points, [SUN], frame(3));

    const instanceWrites = device.calls.writeBuffer.filter(
      (w) => (w.buffer as { label?: string }).label === 'starPoints.instances',
    );
    expect(instanceWrites.map((w) => w.offset)).toEqual([0, 3 * STAR_POINT_CAPACITY * 28]);
  });

  it('refuses a slot outside the ring', () => {
    const device = fakeGpuDevice();
    expect(() =>
      drawStarPoints(newPass(device).pass, readyRenderer(device), [SUN], frame(24)),
    ).toThrow(/out of range/);
  });

  it('with no extinction draws the plain pipeline and binds no extinction group', () => {
    const device = fakeGpuDevice();
    const { pass } = newPass(device);
    drawStarPoints(pass, readyRenderer(device), [SUN], frame(0));

    const commands = device.calls.passes.at(-1)!.commands;
    expect(commands.find((c) => c.method === 'setPipeline')!.args[0]).toMatchObject({
      label: 'plain',
    });
    expect(commands.filter((c) => c.method === 'setBindGroup').map((c) => c.args[0])).toEqual([0]);
  });

  it('with an extinction row draws the extincted pipeline and binds the row and kRgb at group 1', () => {
    const device = fakeGpuDevice();
    const { pass } = newPass(device);
    const extinction = {
      row: {} as GPUTextureView,
      kRgb: [1.1, 1, 0.8] as [number, number, number],
    };
    drawStarPoints(pass, readyRenderer(device), [SUN], { ...frame(0), extinction });

    const commands = device.calls.passes.at(-1)!.commands;
    expect(commands.find((c) => c.method === 'setPipeline')!.args[0]).toMatchObject({
      label: 'extincted',
    });
    expect(commands.filter((c) => c.method === 'setBindGroup').map((c) => c.args[0])).toEqual([
      0, 1,
    ]);
    const kRgbWrite = device.calls.writeBuffer.find(
      (w) => (w.buffer as { label?: string }).label === 'starPoints.extinctionKRgb',
    )!;
    expect(Array.from(kRgbWrite.data as Float32Array)).toEqual(
      Array.from(Float32Array.of(...extinction.kRgb)),
    );
  });
});
