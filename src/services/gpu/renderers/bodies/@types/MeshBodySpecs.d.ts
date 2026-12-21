import type { MeshTextureField } from '../../../../../@types/data/mesh/MeshTextureField';
import type { FloatScratchSpec } from '../../../../../@types/rendering/resources/FloatScratchSpec';
import type { MeshBuffersSpec } from '../../../../../@types/rendering/resources/MeshBuffersSpec';
import type { TextureSpec } from '../../../../../@types/rendering/resources/TextureSpec';
import type { UniformBufferSpec } from '../../../../../@types/rendering/resources/UniformBufferSpec';

/**
 * What one resident mesh body owns, made by `setMesh` from its asset. Freed together
 * (`clearMesh`): a partial release would leave the body resident over dead buffers.
 */
export type MeshBodySpecs = {
  geometry: MeshBuffersSpec<'positions'>;
  /** Written immediately before this body's own draw: a shared buffer would let a later write decide this body's matrix. */
  uniforms: UniformBufferSpec;
  /** rgba16float, 6 layers, full mip chain; mip 0 is captured, 1.. are GGX-prefiltered. */
  probeCube: TextureSpec;
  /** depth32float, one layer: the capture's depth for the host body-m step. */
  probeDepth: TextureSpec;
  /** One float: the asset's bounding radius in metres, which its shadow layer is fitted to. */
  boundingRadiusM: FloatScratchSpec;
} & Record<MeshTextureField, TextureSpec>;
