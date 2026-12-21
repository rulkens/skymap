/**
 * placementRenderer: the GPU placement of the field's dust, arm-cloud, spur-cloud and DIG tiers.
 * The CDF scan tables are keyed by tier (`dust`, `dig`) and each tier's params sit in their own
 * uniform, so one tier's dispatch never overwrites another's inputs.
 */
import type { PlacementRenderer } from '../@types/PlacementRenderer';
import type { PlacementStagingName } from '../@types/PlacementStagingName';
import { createRenderer } from '../../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../../services/gpu/rendererDef';
import { bufferSlot } from '../../../../../services/gpu/resources/bufferSlot';
import { keyed } from '../../../../../services/gpu/resources/keyed';
import { readbackBuffer } from '../../../../../services/gpu/resources/readbackBuffer';
import { storageBuffer } from '../../../../../services/gpu/resources/storageBuffer';
import { uniformBuffer } from '../../../../../services/gpu/resources/uniformBuffer';
import { ISM_MAP_AZ } from '../../ismMap/data/ismMapAz';
import { ISM_MAP_RINGS } from '../../ismMap/data/ismMapRings';
import { ARM_CLOUD_MAX_COUNT } from '../../armClouds/data/armCloudMaxCount';
import { SPUR_CLOUD_MAX_COUNT } from '../../armClouds/data/spurCloudMaxCount';
import { MAX_PARTICLE_COUNT } from '../../dust/utils/dustParticleCloud';
import { ISM_MAP_CDF_ARM_ENVELOPE_FLOATS_PER_ENTRY } from '../../dustCdf/utils/packIsmMapCdfArmEnvelope';
import { ISM_MAP_CDF_PARAMS_BUFFER_SIZE } from '../../dustCdf/utils/packIsmMapCdfParams';
import { CDF_MAX_ARM_COUNT } from '../data/cdfMaxArmCount.constants';
import { PLACEMENT_STAGING_BYTES } from '../data/placementStagingBytes.constants';
import { ARM_CLOUD_ARM_RECORD_FLOATS } from '../utils/packArmCloudArmRecords';
import { ARM_SPUR_CLOUD_RECORD_FLOATS } from '../utils/packArmSpurCloudRecords';
import { PLACE_ARM_CLOUD_PARAMS_BUFFER_SIZE } from '../utils/packPlaceArmCloudParams';
import { PLACE_ARM_SPUR_CLOUD_PARAMS_BUFFER_SIZE } from '../utils/packPlaceArmSpurCloudParams';
import { PLACE_DIG_VEIL_PARAMS_BUFFER_SIZE } from '../utils/packPlaceDigVeilParams';
import { PLACE_DUST_PARAMS_BUFFER_SIZE } from '../utils/packPlaceDustParams';
import { applyPipeline } from './pipelines/applyPipeline';
import { foldPipeline } from './pipelines/foldPipeline';
import { placeArmCloudPipeline } from './pipelines/placeArmCloudPipeline';
import { placeDigVeilPipeline } from './pipelines/placeDigVeilPipeline';
import { placeDustPipeline } from './pipelines/placeDustPipeline';
import { placeSpurCloudPipeline } from './pipelines/placeSpurCloudPipeline';
import { ringScanPipeline } from './pipelines/ringScanPipeline';

export function createPlacementRenderer(device: GPUDevice): PlacementRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'placement',
      pipelines: {
        ringScan: ringScanPipeline(),
        fold: foldPipeline(),
        apply: applyPipeline(),
        placeDust: placeDustPipeline(),
        placeSpurCloud: placeSpurCloudPipeline(),
        placeArmCloud: placeArmCloudPipeline(),
        placeDigVeil: placeDigVeilPipeline(),
      },
      resources: {
        dustParams: uniformBuffer(PLACE_DUST_PARAMS_BUFFER_SIZE),
        spurParams: uniformBuffer(PLACE_ARM_SPUR_CLOUD_PARAMS_BUFFER_SIZE),
        armParams: uniformBuffer(PLACE_ARM_CLOUD_PARAMS_BUFFER_SIZE),
        digParams: uniformBuffer(PLACE_DIG_VEIL_PARAMS_BUFFER_SIZE),
        dustMass: storageBuffer(MAX_PARTICLE_COUNT * 4, undefined, GPUBufferUsage.COPY_SRC),
        armFlux: storageBuffer(ARM_CLOUD_MAX_COUNT * 4, undefined, GPUBufferUsage.COPY_SRC),
        spurFlux: storageBuffer(SPUR_CLOUD_MAX_COUNT * 4, undefined, GPUBufferUsage.COPY_SRC),
        armRecords: bufferSlot(GPUBufferUsage.STORAGE, ARM_CLOUD_ARM_RECORD_FLOATS * 4),
        spurRecords: bufferSlot(GPUBufferUsage.STORAGE, ARM_SPUR_CLOUD_RECORD_FLOATS * 4),
        scans: keyed((_key: string) => ({
          params: uniformBuffer(ISM_MAP_CDF_PARAMS_BUFFER_SIZE),
          prefix: storageBuffer(ISM_MAP_RINGS * ISM_MAP_AZ * 4, undefined, GPUBufferUsage.COPY_SRC),
          ringTotals: storageBuffer(ISM_MAP_RINGS * 4),
          armEnvelope: storageBuffer(
            ISM_MAP_RINGS * CDF_MAX_ARM_COUNT * ISM_MAP_CDF_ARM_ENVELOPE_FLOATS_PER_ENTRY * 4,
          ),
          // 'channel' mode never reads the envelope, but the layout has the binding.
          dummyArmEnvelope: storageBuffer(ISM_MAP_CDF_ARM_ENVELOPE_FLOATS_PER_ENTRY * 4),
        })),
        staging: keyed((name: string) => ({
          buffer: readbackBuffer(PLACEMENT_STAGING_BYTES[name as PlacementStagingName]),
        })),
      },
    }),
  );
}
