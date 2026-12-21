import { bindGroup } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import type { DispatchFn } from '../../../../../../@types/rendering/DispatchFn';
import { bindGroupLayout } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import type { PlaceDustDispatchInput } from '../../@types/PlaceDustDispatchInput';
import type { PlacementDef } from '../../@types/PlacementDef';
import { placementScan } from '../../resident/utils/placementScan';
import { writeUniformBuffer } from '../../../../../../utils/gpu/writeUniformBuffer';
import { PLACE_DUST_LAYOUT } from '../layouts/placeDustLayout';
import { PLACE_DUST_UNIFORMS } from '../uniforms/placeDustUniforms';

const WORKGROUP_SIZE = 256;

/** Map-seeded dust: the CPU decides the slot count, `placeDust.wesl` the slot content (mode included), so nothing waits on a readback. */
export const dispatchPlaceDust: DispatchFn<PlacementDef, [input: PlaceDustDispatchInput]> = (
  pass,
  placement,
  input,
) => {
  const { budget } = input;
  if (budget.count <= 0) return;
  const { device, resources, pipelines } = placement;
  writeUniformBuffer(device, resources.dustParams, PLACE_DUST_UNIFORMS, {
    seed: input.seed,
    count: budget.count,
    childrenPerComplex: budget.childrenPerComplex,
    generatorIsFluid: input.generatorIsFluid ? 1 : 0,
    dustOffset: input.dustOffset,
    gridRings: input.grid.rings,
    gridAz: input.grid.az,
    rMin: input.grid.rMin,
    rMax: input.grid.rMax,
    complexSpread: budget.complexSpread,
    elongation: budget.elongation,
    sigmaZComplex: budget.sigmaZComplex,
    discWeightSum: budget.discWeightSum,
    sizeMin: budget.sizeMin,
    sizeMax: budget.sizeMax,
    discSigmaR: budget.discSigmaR,
    warpStrength: input.warp.warpStrength,
    warpTwist: input.warp.warpTwist,
    warpStartRadius: input.warp.warpStartRadius,
    outerRadius: input.warp.outerRadius,
    extinctionRgb: budget.extinctionRgb,
  });
  pass.setPipeline(pipelines.placeDust);
  pass.setBindGroup(
    0,
    bindGroup(device, PLACE_DUST_LAYOUT, {
      params: resources.dustParams,
      prefixBuf: { buffer: placementScan(placement, 'dust').prefix },
      ringMeansBuf: input.ringMeansBuffer,
      ismMapTex: input.ismMapTexture,
      orientationTex: input.orientationTexture,
      comps: input.fieldCompsBuffer,
      massOut: resources.dustMass,
    }),
  );
  pass.dispatchWorkgroups(Math.ceil(budget.count / WORKGROUP_SIZE));
};
