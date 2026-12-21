/**
 * ismMapRenderer: the ISM map chain as a value. Its small fixed buffers exist from the start;
 * the ~130 MB of textures and the readback staging are keyed, so a field that is off holds none
 * (`ensureIsmMapResources` / `releaseIsmMapResources` are the on and off edges).
 */
import type { IsmMapRenderer } from '../@types/IsmMapRenderer';
import type { IsmStagingName } from '../@types/IsmStagingName';
import type { IsmTextureName } from '../@types/IsmTextureName';
import { createRenderer } from '../../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../../services/gpu/rendererDef';
import { bufferSlot } from '../../../../../services/gpu/resources/bufferSlot';
import { keyed } from '../../../../../services/gpu/resources/keyed';
import { readbackBuffer } from '../../../../../services/gpu/resources/readbackBuffer';
import { storageBuffer } from '../../../../../services/gpu/resources/storageBuffer';
import { textureSpec } from '../../../../../services/gpu/resources/textureSpec';
import { uniformBuffer } from '../../../../../services/gpu/resources/uniformBuffer';
import { ISM_MAP_FLUID_MAX_EVENTS } from '../data/ismMapFluidMaxEvents';
import { ISM_MAP_RINGS } from '../data/ismMapRings';
import { ISM_MAP_SAMPLER } from './samplers/ismMapSampler';
import { ISM_STAGING_BYTES } from '../data/ismStagingBytes.constants';
import { ISM_TEXTURES } from './textures/ismTextures';
import { ISM_MAP_FLUID_CONSTANTS } from './uniforms/ismMapFluidConstants';
import { ISM_MAP_FLUID_EVENT_STRIDE } from '../utils/packIsmMapFluidEvents';
import { armCloudFluxWeightSumPipeline } from './pipelines/armCloudFluxWeightSumPipeline';
import { armSpurFluxWeightSumPipeline } from './pipelines/armSpurFluxWeightSumPipeline';
import { cartesianBakePipeline } from './pipelines/cartesianBakePipeline';
import { coherencePipeline } from './pipelines/coherencePipeline';
import { dustBlurPipeline } from './pipelines/dustBlurPipeline';
import { fieldBlurAzimuthPipeline } from './pipelines/fieldBlurAzimuthPipeline';
import { fieldBlurRingPipeline } from './pipelines/fieldBlurRingPipeline';
import { fluidPackPipeline } from './pipelines/fluidPackPipeline';
import { fluidStepPipeline } from './pipelines/fluidStepPipeline';
import { fluidVelocityPipeline } from './pipelines/fluidVelocityPipeline';
import { ringMeansPipeline } from './pipelines/ringMeansPipeline';
import { survivorSumPipeline } from './pipelines/survivorSumPipeline';
import { tensorBlurAzimuthPipeline } from './pipelines/tensorBlurAzimuthPipeline';
import { tensorBlurRingPipeline } from './pipelines/tensorBlurRingPipeline';
import { tensorPipeline } from './pipelines/tensorPipeline';

export function createIsmMapRenderer(device: GPUDevice): IsmMapRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'ismMap',
      pipelines: {
        fluidVelocity: fluidVelocityPipeline(),
        fluidStep: fluidStepPipeline(),
        fluidPack: fluidPackPipeline(),
        dustBlur: dustBlurPipeline(),
        cartesianBake: cartesianBakePipeline(),
        ringMeans: ringMeansPipeline(),
        survivorSum: survivorSumPipeline(),
        armCloudFluxWeightSum: armCloudFluxWeightSumPipeline(),
        armSpurFluxWeightSum: armSpurFluxWeightSumPipeline(),
        fieldBlurAzimuth: fieldBlurAzimuthPipeline(),
        fieldBlurRing: fieldBlurRingPipeline(),
        tensor: tensorPipeline(),
        tensorBlurAzimuth: tensorBlurAzimuthPipeline(),
        tensorBlurRing: tensorBlurRingPipeline(),
        coherence: coherencePipeline(),
      },
      resources: {
        // rMin/rMax: the present, the cartesian bake and the orientation tensor all read it.
        mapGrid: uniformBuffer('galaxy:ismMapGridUbo', 16),
        ringMeans: storageBuffer(
          'galaxy:ismMapRingMeansBuf',
          ISM_MAP_RINGS * 4,
          undefined,
          GPUBufferUsage.COPY_SRC,
        ),
        fluidConstants: uniformBuffer('galaxy:ismMapFluidConstUbo', ISM_MAP_FLUID_CONSTANTS.size),
        fluidEvents: storageBuffer(
          'galaxy:ismMapFluidEventsBuf',
          ISM_MAP_FLUID_MAX_EVENTS * ISM_MAP_FLUID_EVENT_STRIDE * 4,
        ),
        fluidStepIndex: bufferSlot('galaxy:ismMapFluidStepIndexBuf', GPUBufferUsage.UNIFORM, 256),
        orientationSigma: uniformBuffer('galaxy:ismMapOrientationSigmaUbo', 16),
        orientationPedestal: uniformBuffer('galaxy:ismMapOrientationPedestalUbo', 32),
        survivorParams: uniformBuffer('galaxy:ismMapRingReduceSurvivorParams', 16),
        armCloudFluxParams: uniformBuffer('galaxy:ismMapRingReduceArmCloudFluxWeightSumParams', 16),
        armSpurFluxParams: uniformBuffer('galaxy:ismMapRingReduceArmSpurFluxWeightSumParams', 16),
        dustRenorm: storageBuffer('galaxy:ismMapDustRenorm', 4, undefined, GPUBufferUsage.COPY_SRC),
        armCloudRenorm: storageBuffer(
          'galaxy:ismMapArmCloudRenorm',
          4,
          undefined,
          GPUBufferUsage.COPY_SRC,
        ),
        spurCloudRenorm: storageBuffer(
          'galaxy:ismMapSpurCloudRenorm',
          4,
          undefined,
          GPUBufferUsage.COPY_SRC,
        ),
        mapSampler: ISM_MAP_SAMPLER,
        textures: keyed('galaxy:ismMapTextures', (name) => ({
          texture: textureSpec(`galaxy:ismTex:${name}`, {
            ...ISM_TEXTURES[name as IsmTextureName],
          }),
        })),
        staging: keyed('galaxy:ismMapStaging', (name) => ({
          buffer: readbackBuffer(
            `galaxy:ismStaging:${name}`,
            ISM_STAGING_BYTES[name as IsmStagingName],
          ),
        })),
      },
    }),
  );
}
