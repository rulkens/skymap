import type { ComputePipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { MeshBuffersSpec } from '../../../../@types/rendering/resources/MeshBuffersSpec';
import type { SamplerSpec } from '../../../../@types/rendering/resources/SamplerSpec';
import type { FloatScratchSpec } from '../../../../@types/rendering/resources/FloatScratchSpec';
import type { StateSpec } from '../../../../@types/rendering/resources/StateSpec';
import type { TextureSpec } from '../../../../@types/rendering/resources/TextureSpec';
import type { AtmosphereBundle } from './AtmosphereBundle';

/**
 * The atmosphere as ONE renderer: the three LUT bakes, the sky-view and froxel computes, and
 * the shell, aerial-apply and probe draws. A row declares it whole and waits for all of it.
 * `shellAdd` and `aerialApplyAdd` are absent on a dual-source device, whose `shell` and
 * `aerialApply` are one draw each.
 */
export type AtmosphereDef = RendererDef<
  {
    transmittance: ComputePipelineSpec;
    multiScatter: ComputePipelineSpec;
    skyView: ComputePipelineSpec;
    aerialBake: ComputePipelineSpec;
    shell: RenderPipelineSpec;
    shellAdd?: RenderPipelineSpec;
    probeShellMultiply: RenderPipelineSpec;
    probeShellAdd: RenderPipelineSpec;
    aerialApply: RenderPipelineSpec;
    aerialApplyAdd?: RenderPipelineSpec;
    probeSkyMultiply: RenderPipelineSpec;
    probeSkyAdd: RenderPipelineSpec;
  },
  {
    sampler: SamplerSpec;
    /** Positions only; `composeBodyMvp` scales this unit sphere to the atmosphere-top radius. */
    mesh: MeshBuffersSpec;
    /** Shared 1x1 transparent ring strip for every body without one; zero-initialised, never sampled. */
    placeholderRing: TextureSpec;
    /** ONE volume pair for the renderer: the camera is inside at most one atmosphere. */
    froxelInScatter: TextureSpec;
    froxelTransmittance: TextureSpec;
    /** Filled lazily by `ensureAtmosphereBundle`, one per body that is ever shown. */
    bundles: StateSpec<Map<string, AtmosphereBundle>>;
    /** The sky-view size the bundles hold; `resizeSkyViewLuts` is its only writer. */
    skyViewLut: StateSpec<{ size: readonly [number, number] }>;
    /** One scratch per record: `writeBuffer` copies at call time, so bodies can share them. */
    uniformScratch: FloatScratchSpec;
    depthFrameScratch: FloatScratchSpec;
    skyViewScratch: FloatScratchSpec;
  }
>;
