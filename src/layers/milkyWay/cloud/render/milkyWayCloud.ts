/**
 * milkyWayCloud — generates the app's Milky Way star+dust point cloud on the
 * GPU and hands the resulting instance buffers to the draw side. The app-side
 * reduction of the tool's central-galaxy generation (`createGalaxyModel.ts`'s
 * `setParams`) to the one fixed preset the Milky Way needs, with the live
 * `starCount` folded in as an absolute count (see `MilkyWayCloud`'s docblock
 * for why this module carries no notion of `Tier`).
 *
 * Write → encode → submit, in that order, on the device's one queue: WebGPU
 * processes a queue in submission order, so the compute passes below see the
 * `writeBuffer`'d UBO with no readback and no fence needed.
 */
import type { MilkyWayCloud } from '../@types/MilkyWayCloud';
import type { MilkyWayCloudBuffers } from '../@types/MilkyWayCloudBuffers';
import { MILKY_WAY_GALAXY_PARAMS } from '../../../../data/milkyWay/milkyWayGalaxyParams';
import { carveDustLayout } from '../../../../services/engine/galaxyGenerator/v1/carveDustLayout';
import { carveStarLayout } from '../../../../services/engine/galaxyGenerator/v1/carveStarLayout';
import { classifyHubbleType } from '../../../../services/engine/galaxyGenerator/shared/classifyHubbleType';
import {
  GENERATE_DUST_PIPELINE,
  GENERATE_STARS_PIPELINE,
} from '../../../../services/engine/galaxyGenerator/v1/generationPipelines';
import { allPipelinesReady } from '../../../../../packages/shared/src/services/gpu/pipelines/allPipelinesReady';
import { computePipelineOf } from '../../../../../packages/shared/src/services/gpu/pipelines/computePipelineOf';
import { describeGalaxy } from '../../../../services/engine/galaxyGenerator/shared/describeGalaxy';
import { encodeGeneration } from '../../../../services/engine/galaxyGenerator/v1/encodeGeneration';
import { GEN_RECORD_BYTES } from '../../../../services/engine/galaxyGenerator/v1/genRecordBytes';
import { GENERATION_UBO } from '../../../../services/engine/galaxyGenerator/shared/generationUboLayout';
import { packGenerationUniforms } from '../../../../services/engine/galaxyGenerator/v1/packGenerationUniforms';
import { splitStarBudget } from '../../../../services/engine/galaxyGenerator/v1/splitStarBudget';
import { gpuBuffer } from '../../../../services/gpu/resources/gpuBuffer';

const GENERATION_SPECS = [GENERATE_STARS_PIPELINE, GENERATE_DUST_PIPELINE];

export function createMilkyWayCloud(device: GPUDevice): MilkyWayCloud {
  // The UBO is a fixed size that only ever gets rewritten. The two generation pipelines compile
  // on the first `regenerate` (v2 never generates, so a v2 boot compiles neither).
  const ubo = gpuBuffer(
    device,
    'galaxy:mwGenUbo',
    GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    GENERATION_UBO.byteLength,
  );

  function generate(count: number): MilkyWayCloudBuffers {
    const params = {
      ...MILKY_WAY_GALAXY_PARAMS,
      legacy: { ...MILKY_WAY_GALAXY_PARAMS.legacy, starCount: count },
    };
    const category = classifyHubbleType(params.type);
    const budget = splitStarBudget(category, params);
    const starLayout = carveStarLayout(category, params, budget);
    const dustLayout = carveDustLayout(category, params, budget);

    // A zero-capacity star layout isn't expected for this preset (every
    // category's split seeds bulge/disk/halo), but a zero-size GPUBuffer is
    // invalid, so clamp to one record just in case — same guard as `setParams`.
    const starBuf = gpuBuffer(
      device,
      'galaxy:mwStarVB',
      GPUBufferUsage.VERTEX | GPUBufferUsage.STORAGE,
      Math.max(1, starLayout.capacity) * GEN_RECORD_BYTES,
    );

    // The dust buffer is omitted when the carve yields no dust capacity (an
    // ineligible category). The Milky Way preset always carves dust, but the
    // guard keeps the code honest against a future preset change.
    const dustBuf =
      dustLayout.capacity > 0
        ? gpuBuffer(
            device,
            'galaxy:mwDustVB',
            GPUBufferUsage.VERTEX | GPUBufferUsage.STORAGE,
            dustLayout.capacity * GEN_RECORD_BYTES,
          )
        : null;

    // Local frame: `extra = null`, placement is the draw-side model matrix.
    device.queue.writeBuffer(
      ubo,
      0,
      packGenerationUniforms(describeGalaxy(params), params, budget, null),
    );

    const encoder = device.createCommandEncoder({ label: 'galaxy:mwGenerate' });
    // The generation pipelines compile on the first regenerate, outside any renderer def (pending the Milky Way field design).
    const pipelines = {
      // eslint-disable-next-line no-restricted-syntax -- lazy generation compile, pending the Milky Way field design
      stars: computePipelineOf(device, GENERATE_STARS_PIPELINE),
      // eslint-disable-next-line no-restricted-syntax -- lazy generation compile, pending the Milky Way field design
      dust: computePipelineOf(device, GENERATE_DUST_PIPELINE),
    };
    encodeGeneration({ device, encoder, pipelines, ubo, starBuf, starLayout, dustBuf, dustLayout });
    device.queue.submit([encoder.finish()]);

    return {
      starBuf,
      starCount: starLayout.capacity,
      dustBuf,
      dustCount: dustLayout.capacity,
    };
  }

  // The two mutable cells: the current generation's buffers and the
  // starCount that produced them, both replaced wholesale on each regenerate
  // rather than mutated field-by-field. `currentCount` is what lets
  // `reconcile` detect a stale generation without keeping its own shadow copy
  // of the value — the generator is the one place that fact is true.
  // Nothing is generated at creation: the v2 field never draws this cloud, so
  // the first `reconcile` (which the planner calls only while v1 draws) does.
  let current: MilkyWayCloudBuffers | null = null;
  let currentCount = 0;
  let waiting = false;
  let destroyed = false;

  // Handed out until the first generation lands: zero instances, so a draw records nothing.
  const empty: MilkyWayCloudBuffers = {
    starBuf: gpuBuffer(device, 'galaxy:mwStarVB-empty', GPUBufferUsage.VERTEX, GEN_RECORD_BYTES),
    starCount: 0,
    dustBuf: null,
    dustCount: 0,
  };

  function buffers(): MilkyWayCloudBuffers {
    return current ?? empty;
  }

  function pending(): boolean {
    return waiting;
  }

  function starCountOf(): number {
    return currentCount;
  }

  function regenerate(count: number): void {
    // Asking starts both compiles; generation waits until they land (the planner votes `loading`).
    waiting = !allPipelinesReady(device, GENERATION_SPECS);
    if (waiting) return;
    // Tear down only the vertex buffers — the UBO is reused (fixed size,
    // rewritten by `generate`). Then dispatch the new generation at the given
    // count.
    current?.starBuf.destroy();
    current?.dustBuf?.destroy();
    current = generate(count);
    currentCount = count;
  }

  function reconcile(wantedCount: number): void {
    if (current === null || currentCount !== wantedCount) regenerate(wantedCount);
  }

  function destroy(): void {
    if (destroyed) return;
    destroyed = true;
    current?.starBuf.destroy();
    current?.dustBuf?.destroy();
    empty.starBuf.destroy();
    ubo.destroy();
  }

  return { buffers, pending, starCount: starCountOf, reconcile, regenerate, destroy };
}
