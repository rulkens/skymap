import type { MapLayersSpec } from '../../../../@types/rendering/resources/MapLayersSpec';
import type { MeshBuffersSpec } from '../../../../@types/rendering/resources/MeshBuffersSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';
import type { TexturedBodyId } from './TexturedBodyId';

/**
 * The textured sphere's resources: the shared mesh, and per body its own map layers and uniform
 * buffer, so a later body's draw in the same frame never races a `queue.writeBuffer` against the
 * pending `queue.submit`.
 */
export type TexturedBodyResourceSpecs = { readonly mesh: MeshBuffersSpec } & {
  readonly [K in TexturedBodyId as `${K}Maps`]: MapLayersSpec;
} & {
  readonly [K in TexturedBodyId as `${K}Uniforms`]: UniformBufferSpec;
};
