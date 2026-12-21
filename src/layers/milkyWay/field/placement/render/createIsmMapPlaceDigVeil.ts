/**
 * createIsmMapPlaceDigVeil — the GPU placement kernel for the DIG veil,
 * mirroring `buildDigVeil`'s complex/children placement loop (`buildHiiShellsAndYoungWithSegments.ts`).
 * The CPU decides slot COUNT (`computeDigVeilBudget.ts`); `placeDigVeil.wesl`
 * decides slot CONTENT, including the map-usability gate itself (`usesMap`),
 * so nothing on this path depends on a CPU `ismMap` readback.
 * `dispatchPlaceDigVeil` rebuilds its bind group every call: the CDF prefix
 * buffer and `hiiComps` buffer can both change identity.
 */
import { bindGroupLayout } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { computePipeline } from '../../../../../../packages/shared/src/services/gpu/pipelines/computePipeline';
import { PLACE_DIG_VEIL_LAYOUT, PLACE_DIG_VEIL_PIPELINE } from './ismMapPlacePipelines';

import {
  packPlaceDigVeilParams,
  PLACE_DIG_VEIL_PARAMS_BUFFER_SIZE,
} from '../utils/packPlaceDigVeilParams';
import type { PlaceDigVeilParamsInput } from '../utils/packPlaceDigVeilParams';
import { FIELD_COMPONENT_FLOATS } from '../../header/utils/packFieldUniforms';
import { DIG_MAX_COUNT } from '../../starFormation/data/digVeilBudget';
import type { PlaceDigVeilDispatchInput } from '../@types/PlaceDigVeilDispatchInput';
import type { IsmMapPlaceDigVeil } from '../@types/IsmMapPlaceDigVeil';

const PLACE_DIG_VEIL_WORKGROUP_SIZE = 256;

function toUniformInput(input: PlaceDigVeilDispatchInput): PlaceDigVeilParamsInput {
  const { budget } = input;
  return {
    seed: input.seed,
    count: budget.count,
    childrenPerComplex: budget.childrenPerComplex,
    reservationOffset: input.reservationOffset,
    generatorIsFluid: input.generatorIsFluid,
    cdfRings: input.cdfRings,
    cdfAz: input.cdfAz,
    cdfRMin: input.cdfRMin,
    cdfRMax: input.cdfRMax,
    complexSpread: budget.complexSpread,
    elongation: budget.elongation,
    coherence: budget.coherence,
    amplitudeBase: budget.amplitudeBase,
    scaleHeight: budget.scaleHeight,
    sigmaMin: budget.sigmaMin,
    sigmaMax: budget.sigmaMax,
    textureWeight: budget.textureWeight,
    warpStrength: input.warp.warpStrength,
    warpTwist: input.warp.warpTwist,
    warpStartRadius: input.warp.warpStartRadius,
    outerRadius: input.warp.outerRadius,
    color: budget.color,
  };
}

export async function createIsmMapPlaceDigVeil(device: GPUDevice): Promise<IsmMapPlaceDigVeil> {
  const pipeline = await computePipeline(device, PLACE_DIG_VEIL_PIPELINE);
  const paramsBuffer = device.createBuffer({
    label: 'galaxy:placeDigVeilParams',
    size: PLACE_DIG_VEIL_PARAMS_BUFFER_SIZE,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const readbackByteSize = DIG_MAX_COUNT * FIELD_COMPONENT_FLOATS * 4;
  const readbackBuffer = device.createBuffer({
    label: 'galaxy:placeDigVeilReadback',
    size: readbackByteSize,
    usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
  });

  function encode(enc: GPUCommandEncoder, input: PlaceDigVeilDispatchInput): void {
    const { budget } = input;
    device.queue.writeBuffer(paramsBuffer, 0, packPlaceDigVeilParams(toUniformInput(input)));
    const bindGroup = device.createBindGroup({
      label: 'galaxy:placeDigVeilBG',
      layout: bindGroupLayout(device, PLACE_DIG_VEIL_LAYOUT),
      entries: [
        { binding: 0, resource: { buffer: paramsBuffer } },
        { binding: 1, resource: { buffer: input.prefixBuffer } },
        { binding: 2, resource: { buffer: input.hiiCompsBuffer } },
      ],
    });
    const pass = enc.beginComputePass({ label: 'galaxy:placeDigVeilPass' });
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, bindGroup);
    pass.dispatchWorkgroups(Math.ceil(budget.count / PLACE_DIG_VEIL_WORKGROUP_SIZE));
    pass.end();
  }

  return {
    dispatchPlaceDigVeil(enc, input): void {
      if (input.budget.count <= 0) return;
      encode(enc, input);
    },

    async dispatchAndReadbackDigVeil(input): Promise<Float32Array> {
      const { budget } = input;
      if (budget.count <= 0) return new Float32Array(0);
      const enc = device.createCommandEncoder({ label: 'galaxy:placeDigVeilDebugDispatch' });
      encode(enc, input);
      const byteSize = budget.count * FIELD_COMPONENT_FLOATS * 4;
      const byteOffset = input.reservationOffset * FIELD_COMPONENT_FLOATS * 4;
      enc.copyBufferToBuffer(input.hiiCompsBuffer, byteOffset, readbackBuffer, 0, byteSize);
      device.queue.submit([enc.finish()]);

      await readbackBuffer.mapAsync(GPUMapMode.READ, 0, byteSize);
      try {
        return new Float32Array(readbackBuffer.getMappedRange(0, byteSize).slice(0));
      } finally {
        readbackBuffer.unmap();
      }
    },

    dispose(): void {
      paramsBuffer.destroy();
      readbackBuffer.destroy();
    },
  };
}
