import { bindGroup } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import type { DispatchFn } from '../../../../../../@types/rendering/DispatchFn';
import { bindGroupLayout } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { writeInstances } from '../../../../../../utils/gpu/writeInstances';
import { armAgeWeight } from '../../../arms/utils/dustLaneFeatures';
import { ensureBufferBytes } from '../../../../../../services/gpu/resources/ensureBufferBytes';
import { COMPLEX_SPREAD_RATIO } from '../../../armClouds/data/complexSpreadRatio';
import { COMPLEX_HEIGHT_RATIO } from '../../../armClouds/data/complexHeightRatio';
import { tiltReferenceRadius } from '../../../armClouds/utils/tiltReferenceRadius';
import { armCrossSigma } from '../../../arms/utils/armCrossSigma';
import { DISC_SIGMA_RATIOS, DISC_SURFACE_WEIGHTS } from '../../../mixture/data/discSurfaceFit';
import { discLightScaleLength } from '../../../mixture/utils/discLightScaleLength';
import type { PlaceArmCloudDispatchInput } from '../../@types/PlaceArmCloudDispatchInput';
import type { PlacementDef } from '../../@types/PlacementDef';
import { ARM_CLOUD_ARM_RECORD } from '../../data/armCloudArmRecord.constants';
import { writeUniformBuffer } from '../../../../../../utils/gpu/writeUniformBuffer';
import { PLACE_ARM_CLOUD_LAYOUT } from '../layouts/placeArmCloudLayout';
import { PLACE_ARM_CLOUD_UNIFORMS } from '../uniforms/placeArmCloudUniforms';

const WORKGROUP_SIZE = 256;

/**
 * The arm-cloud tier: the CPU decides the count and the per-arm pick weights, the shader the arm
 * pick, the rejection-sampled position and the clump scatter. Places nothing, and opens no
 * dispatch, when there are no arms or every pick weight collapsed (the weighted pick would
 * divide by an empty table).
 */
export const dispatchPlaceArmCloud: DispatchFn<
  PlacementDef,
  [input: PlaceArmCloudDispatchInput]
> = (pass, placement, input) => {
  if (input.count <= 0 || input.geometry.arms.length === 0) return;
  const { arms } = input.geometry;
  // The pick weight is computed here, not in the shader, which only reads the resulting table.
  const weight = Float32Array.from(arms, armAgeWeight);
  const weightSum = weight.reduce((s, w) => s + w, 0);
  if (!(weightSum > 0)) return;
  const { device, resources, pipelines } = placement;
  const recordsData = new Float32Array((arms.length * ARM_CLOUD_ARM_RECORD.size) >> 2);
  writeInstances(
    ARM_CLOUD_ARM_RECORD,
    recordsData,
    {
      phase: Float32Array.from(arms, (a) => a.phase),
      pitch: Float32Array.from(arms, (a) => a.pitch),
      meanderAmp: Float32Array.from(arms, (a) => a.meanderAmp),
      meanderFreq: Float32Array.from(arms, (a) => a.meanderFreq),
      meanderPhase: Float32Array.from(arms, (a) => a.meanderPhase),
      waveF1: Float32Array.from(arms, (a) => a.waveF1),
      waveP1: Float32Array.from(arms, (a) => a.waveP1),
      waveF2: Float32Array.from(arms, (a) => a.waveF2),
      waveP2: Float32Array.from(arms, (a) => a.waveP2),
      fadeRadius: Float32Array.from(arms, (a) => a.fadeRadius),
      spanStartLogR: Float32Array.from(arms, (a) => a.spanStartLogR),
      weight,
    },
    arms.length,
  );
  const records = ensureBufferBytes(device, resources.armRecords, recordsData.byteLength);
  device.queue.writeBuffer(records, 0, recordsData);

  const { geometry, tuning } = input;
  const hLight = discLightScaleLength(geometry);
  const cloud = tuning.arms.cloud;
  writeUniformBuffer(device, resources.armParams, PLACE_ARM_CLOUD_UNIFORMS, {
    seed: input.seed,
    count: input.count,
    armCount: geometry.arms.length,
    reservationOffset: input.offset,
    childrenPerComplex: Math.max(1, Math.round(1 + 15 * cloud.clumpiness)),
    armWeightSum: weightSum,
    elongation: cloud.elongation,
    sizeScale: cloud.sizeScale,
    complexSpread: armCrossSigma(hLight, geometry, tuning) * COMPLEX_SPREAD_RATIO,
    sigmaZComplex: geometry.diskHeight * COMPLEX_HEIGHT_RATIO,
    widthScale: tuning.arms.widthScale,
    excessScaleRatio: tuning.arms.excessScaleRatio,
    hLight,
    tiltRefRadius: tiltReferenceRadius(geometry),
    radialBias: Math.max(0, cloud.radialBias),
    youngFraction: geometry.youngFraction,
    discSigmaR: [
      DISC_SIGMA_RATIOS[0] * hLight,
      DISC_SIGMA_RATIOS[1] * hLight,
      DISC_SIGMA_RATIOS[2] * hLight,
      DISC_SIGMA_RATIOS[3] * hLight,
    ],
    discWeightSum: DISC_SURFACE_WEIGHTS.reduce((s, w) => s + w, 0),
    warpStrength: geometry.warpStrength,
    warpTwist: geometry.warpTwist,
    warpStartRadius: geometry.warpStartRadius,
    outerRadius: geometry.outerRadius,
    armStartRadius: geometry.armStartRadius,
    armInnerRampW: geometry.armInnerRampW,
    armFullRadius: geometry.armFullRadius,
    waveAmount: geometry.waveAmount,
    diskScaleLen: geometry.diskScaleLen,
    cloudFlux: input.flux,
  });
  pass.setPipeline(pipelines.placeArmCloud);
  pass.setBindGroup(
    0,
    // The records buffer is also bound as the shader's dead `array<f32>` pass-through at 4.
    bindGroup(device, PLACE_ARM_CLOUD_LAYOUT, {
      params: resources.armParams,
      armRecords: records,
      passThroughOrientationTex: input.orientationTexture,
      comps: input.fieldCompsBuffer,
      passThroughPrefixBuf: records,
      fluxWeightOut: resources.armFlux,
    }),
  );
  pass.dispatchWorkgroups(Math.ceil(input.count / WORKGROUP_SIZE));
};
