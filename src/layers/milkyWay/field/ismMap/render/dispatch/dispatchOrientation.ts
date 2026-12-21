import { bindGroup } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import type { DispatchFn } from '../../../../../../@types/rendering/DispatchFn';
import type { IsmMapDef } from '../../@types/IsmMapDef';
import type { IsmMapOrientationDispatchInput } from '../@types/IsmMapOrientationDispatchInput';
import type { OrientationStage } from '../@types/OrientationStage';
import { ISM_MAP_AZ } from '../../data/ismMapAz';
import { ISM_MAP_RINGS } from '../../data/ismMapRings';
import { ISM_MAP_WORKGROUP_SIZE } from '../../data/ismMapWorkgroupSize';
import { ismTexture } from '../../resident/utils/ismTexture';
import { COHERENCE_LAYOUT } from '../layouts/coherenceLayout';
import { FIELD_BLUR_AZIMUTH_LAYOUT } from '../layouts/fieldBlurAzimuthLayout';
import { FIELD_BLUR_RING_LAYOUT } from '../layouts/fieldBlurRingLayout';
import { TENSOR_BLUR_LAYOUT } from '../layouts/tensorBlurLayout';
import { TENSOR_LAYOUT } from '../layouts/tensorLayout';

/** Ordered as they dispatch: each stage reads the previous stage's write. The tensor takes the grid uniform, the coherence none. */
const STAGES: readonly OrientationStage[] = [
  {
    pipeline: 'fieldBlurAzimuth',
    src: 'map',
    dst: 'orientationFieldBlur',
    bind: ({ device, resources }, srcTex, dst) =>
      bindGroup(device, FIELD_BLUR_AZIMUTH_LAYOUT, {
        srcTex,
        dst,
        sigma: resources.orientationSigma,
        pedestal: resources.orientationPedestal,
      }),
  },
  {
    pipeline: 'fieldBlurRing',
    src: 'orientationFieldBlur',
    dst: 'orientationFieldSmooth',
    bind: ({ device, resources }, srcTex, dst) =>
      bindGroup(device, FIELD_BLUR_RING_LAYOUT, { srcTex, dst, sigma: resources.orientationSigma }),
  },
  {
    pipeline: 'tensor',
    src: 'orientationFieldSmooth',
    dst: 'orientationTensorRaw',
    bind: ({ device, resources }, srcTex, dst) =>
      bindGroup(device, TENSOR_LAYOUT, { srcTex, dst, grid: resources.mapGrid }),
  },
  {
    pipeline: 'tensorBlurAzimuth',
    src: 'orientationTensorRaw',
    dst: 'orientationTensorBlur',
    bind: ({ device, resources }, srcTex, dst) =>
      bindGroup(device, TENSOR_BLUR_LAYOUT, { srcTex, dst, sigma: resources.orientationSigma }),
  },
  {
    pipeline: 'tensorBlurRing',
    src: 'orientationTensorBlur',
    dst: 'orientationTensorFinal',
    bind: ({ device, resources }, srcTex, dst) =>
      bindGroup(device, TENSOR_BLUR_LAYOUT, { srcTex, dst, sigma: resources.orientationSigma }),
  },
  {
    pipeline: 'coherence',
    src: 'orientationTensorFinal',
    dst: 'orientation',
    bind: ({ device }, srcTex, dst) => bindGroup(device, COHERENCE_LAYOUT, { srcTex, dst }),
  },
];

/**
 * The structure-tensor chain over the map: field blur, tensor, tensor blur, coherence, six
 * dispatches in one pass. The tensor reads the grid from `mapGrid`, which the ismMap row wrote; a zero-initialised map makes this
 * safe before the generator has ever run.
 */
export const dispatchOrientation: DispatchFn<IsmMapDef, [input: IsmMapOrientationDispatchInput]> = (
  pass,
  ism,
  { grid, sigmaDerivTexels, sigmaIntegTexels, gasFloor, gasScaleLength, ambient },
) => {
  const { device, resources, pipelines } = ism;
  device.queue.writeBuffer(
    resources.orientationSigma,
    0,
    new Float32Array([sigmaDerivTexels, sigmaIntegTexels, 0, 0]),
  );
  // The pedestal the azimuth blur subtracts before the gradient: gasFloor/gasScaleLength/rMin/rMax/ambient.
  device.queue.writeBuffer(
    resources.orientationPedestal,
    0,
    new Float32Array([gasFloor, gasScaleLength, grid.rMin, grid.rMax, ambient, 0, 0, 0]),
  );
  for (const stage of STAGES) {
    pass.setPipeline(pipelines[stage.pipeline]);
    pass.setBindGroup(0, stage.bind(ism, ismTexture(ism, stage.src), ismTexture(ism, stage.dst)));
    pass.dispatchWorkgroups(
      ISM_MAP_AZ / ISM_MAP_WORKGROUP_SIZE,
      ISM_MAP_RINGS / ISM_MAP_WORKGROUP_SIZE,
    );
  }
};
