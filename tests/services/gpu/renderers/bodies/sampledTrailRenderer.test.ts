/** sampledTrailRenderer: the track upload is keyed on the tracks array, and draw i takes slot i. */

import { describe, expect, it } from 'vitest';
import type { SampledTrail } from '../../../../../src/@types/rendering/sampledTrailRenderer/SampledTrail';
import type { SampledTrailGeometry } from '../../../../../src/@types/rendering/sampledTrailRenderer/SampledTrailGeometry';
import type { SceneBodyId } from '../../../../../src/@types/scene/SceneBodyId';
import { ready } from '../../../../../src/services/gpu/ready';
import { SAMPLED_TRAIL_INITIAL_VERTICES } from '../../../../../src/services/gpu/renderers/bodies/data/sampledTrailInitialVertices.constants';
import { SAMPLED_TRAIL_VERTEX_LAYOUT } from '../../../../../src/services/gpu/renderers/bodies/render/layouts/sampledTrailVertexLayout';
import { SAMPLED_TRAIL_SLOT_STRIDE } from '../../../../../src/services/gpu/renderers/bodies/data/sampledTrailSlotStride.constants';
import { drawSampledTrails } from '../../../../../src/services/gpu/renderers/bodies/render/draw/drawSampledTrails';
import { createSampledTrailRenderer } from '../../../../../src/services/gpu/renderers/bodies/render/sampledTrailRenderer';
import { uploadTrailGeometry } from '../../../../../src/services/gpu/renderers/bodies/render/uploadTrailGeometry';
import { commandsNamed } from '../../../../helpers/gpu/fakePass';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';

const piece = (): SampledTrailGeometry => ({
  centreId: 'sun' as SceneBodyId,
  tDays: new Float64Array(3),
  relMpc: new Float64Array([0, 0, 0, 1, 0, 0, 2, 0, 0]),
});
const track = (): SampledTrail => ({ id: 'probe', whole: piece(), near: [] });

async function setup() {
  const device = fakeGpuDevice();
  const renderer = createSampledTrailRenderer(device, 'rgba16float');
  await compiled(device, ...Object.values(renderer.pipelines));
  return { device, trails: ready(device, renderer)! };
}

const frame = {
  vp: new Float32Array(16),
  camPosMpc: [0, 0, 0] as const,
  viewportPx: [100, 100] as const,
  pxPerRad: 1,
  occluders: {
    count: 0,
    spheresKm: new Float32Array(64),
    slotsKm: Array.from({ length: 16 }, () => new Float32Array(4)),
  },
  depth: { frame: null, view: {} as GPUTextureView },
};

describe('sampledTrailRenderer', () => {
  it('uploads the track buffer once per tracks array', async () => {
    const { device, trails } = await setup();
    const tracks = [track()];
    const first = uploadTrailGeometry(trails, tracks);
    expect(uploadTrailGeometry(trails, tracks)).toBe(first);
    expect(device.calls.writeBuffer).toHaveLength(1);
    uploadTrailGeometry(trails, [track()]);
    expect(device.calls.writeBuffer).toHaveLength(2);
  });

  it('a fresh renderer uploads tracks another renderer already uploaded', async () => {
    const a = await setup();
    const b = await setup();
    const tracks = [track()];
    uploadTrailGeometry(a.trails, tracks);
    uploadTrailGeometry(b.trails, tracks);
    expect(b.device.calls.writeBuffer).toHaveLength(1);
  });

  it('grows the track buffer for tracks past the initial capacity and writes every vertex', async () => {
    const { device, trails } = await setup();
    const vertices = SAMPLED_TRAIL_INITIAL_VERTICES + 10;
    const long: SampledTrail = {
      id: 'probe',
      whole: { ...piece(), relMpc: new Float64Array(vertices * 3) },
      near: [],
    };
    const tracks = [long];
    const upload = uploadTrailGeometry(trails, tracks);
    const buffer = trails.resources.geometry.current!;
    expect(buffer.size).toBeGreaterThanOrEqual(
      vertices * SAMPLED_TRAIL_VERTEX_LAYOUT[0].arrayStride,
    );
    const write = device.calls.writeBuffer.at(-1)!;
    expect(write.buffer).toBe(buffer);
    expect((write.data as Float32Array).length).toBe(vertices * 6);
    // The key survives the regrow, so the same tracks array is not uploaded twice.
    uploadTrailGeometry(trails, tracks);
    expect(device.calls.writeBuffer.at(-1)).toBe(write);
  });

  it('gives draw i uniform slot i', async () => {
    const { device, trails } = await setup();
    const tracks = [track()];
    const upload = uploadTrailGeometry(trails, tracks);
    const pass = device.createCommandEncoder().beginRenderPass({} as GPURenderPassDescriptor);
    const one = {
      piece: tracks[0]!.whole,
      color: [1, 1, 1] as const,
      opacity: 1,
      segmentCount: 2,
      centreMpc: [0, 0, 0] as const,
      headMpc: null,
      fadeMpc: [0, 0, 0] as const,
      fadeRadiusMpc: 0,
    };
    drawSampledTrails(pass, trails, upload, frame, [one, one]);
    const groups = commandsNamed(device.calls.passes.at(-1)!.commands, 'setBindGroup');
    expect(groups.map((c) => c.args[2])).toEqual([[0], [SAMPLED_TRAIL_SLOT_STRIDE]]);
  });
});
