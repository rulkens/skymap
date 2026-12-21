import type { FloatScratchSpec } from '../../../../@types/rendering/resources/FloatScratchSpec';
import type { TextureSpec } from '../../../../@types/rendering/resources/TextureSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';

/**
 * What one body's atmosphere owns, made the first time its LUTs are baked. Every body has its
 * own buffers and LUTs because `queue.writeBuffer` interleaved with `submit` does not preserve
 * order: a buffer shared across bodies would let a later body's write corrupt an earlier draw.
 */
export type AtmosphereBodySpecs = {
  /** `ScatteringParams`: the body's constituents, written once when its LUTs bake. */
  scattering: UniformBufferSpec;
  skyViewParams: UniformBufferSpec;
  /** The main view's `AtmosphereUniforms`, also read by the froxel bake and the aerial apply. */
  shell: UniformBufferSpec;
  shellDepthFrame: UniformBufferSpec;
  /** The probe faces' own copies of the two above, so a face never reads the main view's write. */
  probeShell: UniformBufferSpec;
  probeDepthFrame: UniformBufferSpec;
  probeSky: UniformBufferSpec;
  transmittanceLut: TextureSpec;
  multiScatterLut: TextureSpec;
  /** Re-made by `resizeSkyViewLuts` when the data tier changes its size. */
  skyViewLut: TextureSpec;
  /** The record the sky-view LUT was last baked from, NaN while it holds no bake: `dispatchSkyView` skips an unchanged one. */
  skyViewRecord: FloatScratchSpec;
};
