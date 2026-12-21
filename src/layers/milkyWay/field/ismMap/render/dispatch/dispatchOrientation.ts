import { cachedBindGroup } from '../../../../../../services/gpu/resources/cachedBindGroup';
import type { BindableResource } from '../../../../../../@types/rendering/resources/BindableResource';
import type { DispatchFn } from '../../../../../../@types/rendering/DispatchFn';
import { bindGroupLayout } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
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
import { TENSOR_LAYOUT } from '../layouts/tensorLayout';

/** Ordered as they dispatch: each stage reads the previous stage's write. The tensor takes the grid uniform, the coherence none. */
const STAGES: readonly OrientationStage[] = [
  {
    pipeline: 'fieldBlurAzimuth',
    layout: FIELD_BLUR_AZIMUTH_LAYOUT,
    src: 'map',
    dst: 'orientationFieldBlur',
    uniform: 'orientationSigma',
  },
  {
    pipeline: 'fieldBlurRing',
    layout: FIELD_BLUR_RING_LAYOUT,
    src: 'orientationFieldBlur',
    dst: 'orientationFieldSmooth',
    uniform: 'orientationSigma',
  },
  {
    pipeline: 'tensor',
    layout: TENSOR_LAYOUT,
    src: 'orientationFieldSmooth',
    dst: 'orientationTensorRaw',
    uniform: 'mapGrid',
  },
  {
    pipeline: 'tensorBlurAzimuth',
    layout: TENSOR_LAYOUT,
    src: 'orientationTensorRaw',
    dst: 'orientationTensorBlur',
    uniform: 'orientationSigma',
  },
  {
    pipeline: 'tensorBlurRing',
    layout: TENSOR_LAYOUT,
    src: 'orientationTensorBlur',
    dst: 'orientationTensorFinal',
    uniform: 'orientationSigma',
  },
  {
    pipeline: 'coherence',
    layout: COHERENCE_LAYOUT,
    src: 'orientationTensorFinal',
    dst: 'orientation',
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
    const resourcesBound: BindableResource[] = [
      ismTexture(ism, stage.src),
      ismTexture(ism, stage.dst),
    ];
    if (stage.uniform) resourcesBound.push(resources[stage.uniform]);
    if (stage.pipeline === 'fieldBlurAzimuth') resourcesBound.push(resources.orientationPedestal);
    pass.setPipeline(pipelines[stage.pipeline]);
    pass.setBindGroup(0, cachedBindGroup(device, stage.layout, ...resourcesBound));
    pass.dispatchWorkgroups(
      ISM_MAP_AZ / ISM_MAP_WORKGROUP_SIZE,
      ISM_MAP_RINGS / ISM_MAP_WORKGROUP_SIZE,
    );
  }
};
