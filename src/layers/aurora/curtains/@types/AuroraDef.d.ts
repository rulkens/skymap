import type { ComputePipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { StorageBufferSpec } from '../../../../@types/rendering/resources/StorageBufferSpec';
import type { TextureSpec } from '../../../../@types/rendering/resources/TextureSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';

/**
 * The curtain march: its one draw, and the bake of the air table it dims by. The band it marches
 * through is not here: the band slot owns that, and a draw is handed it.
 */
export type AuroraDef = RendererDef<
  { march: RenderPipelineSpec; transmittance: ComputePipelineSpec },
  {
    uniforms: UniformBufferSpec;
    /** Earth's `ScatteringParams`, for the transmittance bake alone. */
    scattering: UniformBufferSpec;
    /** The forecast grid, r8unorm: the Outline debug view draws it. */
    oval: TextureSpec;
    /** The pleat strip, r8unorm 3D; `uploadCurtainFlipbook` fills it. */
    flipbook: TextureSpec;
    /** rg16float, N x 1: r the green and fringe deposition by height, g the red line's. */
    profiles: TextureSpec;
    /** Earth's atmosphere transmittance, rgba16float; `bakeEarthTransmittance` fills it. */
    transmittanceLut: TextureSpec;
    /** r8unorm, BLUE_NOISE_MASK_SIZE wide, slices stacked vertically; the mask slot fills it. */
    jitterMask: TextureSpec;
    /** `OvalBandTable.table`. */
    bandTable: StorageBufferSpec;
  }
>;
