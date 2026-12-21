import type { ComputePipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { RendererDef } from '../../../../../@types/rendering/RendererDef';
import type { GrowableBufferSpec } from '../../../../../@types/rendering/resources/GrowableBufferSpec';
import type { KeyedSpec } from '../../../../../@types/rendering/resources/KeyedSpec';
import type { ReadbackBufferSpec } from '../../../../../@types/rendering/resources/ReadbackBufferSpec';
import type { SamplerSpec } from '../../../../../@types/rendering/resources/SamplerSpec';
import type { StorageBufferSpec } from '../../../../../@types/rendering/resources/StorageBufferSpec';
import type { TextureSpec } from '../../../../../@types/rendering/resources/TextureSpec';
import type { UniformBufferSpec } from '../../../../../@types/rendering/resources/UniformBufferSpec';

/**
 * The ISM map chain as data: the fluid generator, its dust blur and cartesian re-bake, the
 * orientation tensor chain and the per-ring reductions. The fixed buffers are small; the
 * textures (~130 MB) and the readback staging are keyed so only a field that is on holds them.
 */
export type IsmMapDef = RendererDef<
  Record<
    | 'fluidVelocity'
    | 'fluidStep'
    | 'fluidPack'
    | 'dustBlur'
    | 'cartesianBake'
    | 'ringMeans'
    | 'survivorSum'
    | 'armCloudFluxWeightSum'
    | 'armSpurFluxWeightSum'
    | 'fieldBlurAzimuth'
    | 'fieldBlurRing'
    | 'tensor'
    | 'tensorBlurAzimuth'
    | 'tensorBlurRing'
    | 'coherence',
    ComputePipelineSpec
  >,
  {
    /** rMin/rMax of the log-polar grid: written by \`writeIsmMapGrid\` before every rebuild; read by the present, the cartesian bake and the orientation tensor. */
    mapGrid: UniformBufferSpec;
    /** One f32 a ring (dust row means): written by \`dispatchRingMeans\` after each map rebuild; read by the present and both CDF scans. */
    ringMeans: StorageBufferSpec;
    fluidConstants: UniformBufferSpec;
    /** Fluid event impulses, sized at the cap: \`dispatchIsmMapFluid\` rewrites the used prefix each rebuild and binds a sub-range of it. */
    fluidEvents: StorageBufferSpec;
    /** One aligned uniform slot per fluid step: regrown by \`dispatchIsmMapFluid\` when the step count rises. */
    fluidStepIndex: GrowableBufferSpec;
    orientationSigma: UniformBufferSpec;
    orientationPedestal: UniformBufferSpec;
    survivorParams: UniformBufferSpec;
    armCloudFluxParams: UniformBufferSpec;
    armSpurFluxParams: UniformBufferSpec;
    /** Larson dust renorm scale: written on the GPU by \`dispatchSurvivorSum\`, read by the dust-map fragment; the CPU never learns it. */
    dustRenorm: StorageBufferSpec;
    /** Arm-cloud flux renorm scale: written by \`dispatchArmCloudFluxWeightSum\`, read by the splat fragment. */
    armCloudRenorm: StorageBufferSpec;
    /** Spur-cloud flux renorm scale: written by \`dispatchArmSpurFluxWeightSum\`, read by the splat fragment. */
    spurCloudRenorm: StorageBufferSpec;
    mapSampler: SamplerSpec;
    /** The 14 ISM textures (~130 MB): allocated by \`ensureIsmMapResources\` on the field's on edge, freed on its off edge. */
    textures: KeyedSpec<{ texture: TextureSpec }>;
    /** CPU-readable copies (map, orientation, ring means, renorms): allocated by the first readback job, freed on field-off. */
    staging: KeyedSpec<{ buffer: ReadbackBufferSpec }>;
  }
>;
