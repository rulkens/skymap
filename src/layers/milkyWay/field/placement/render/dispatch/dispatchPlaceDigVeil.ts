import { bindGroup } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import type { DispatchFn } from '../../../../../../@types/rendering/DispatchFn';
import { bindGroupLayout } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import type { PlaceDigVeilDispatchInput } from '../../@types/PlaceDigVeilDispatchInput';
import type { PlacementDef } from '../../@types/PlacementDef';
import { packPlaceDigVeilParams } from '../../utils/packPlaceDigVeilParams';
import { placementScan } from '../../resident/utils/placementScan';
import { PLACE_DIG_VEIL_LAYOUT } from '../layouts/placeDigLayout';

const WORKGROUP_SIZE = 256;

/** The DIG veil: the CPU decides the count, `placeDigVeil.wesl` the content, including the map-usability gate itself. */
export const dispatchPlaceDigVeil: DispatchFn<PlacementDef, [input: PlaceDigVeilDispatchInput]> = (
  pass,
  placement,
  input,
) => {
  const { budget } = input;
  if (budget.count <= 0) return;
  const { device, resources, pipelines } = placement;
  device.queue.writeBuffer(
    resources.digParams,
    0,
    packPlaceDigVeilParams({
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
    }),
  );
  pass.setPipeline(pipelines.placeDigVeil);
  pass.setBindGroup(
    0,
    bindGroup(device, PLACE_DIG_VEIL_LAYOUT, {
      params: resources.digParams,
      prefixBuf: { buffer: placementScan(placement, 'dig').prefix },
      comps: input.hiiCompsBuffer,
    }),
  );
  pass.dispatchWorkgroups(Math.ceil(budget.count / WORKGROUP_SIZE));
};
