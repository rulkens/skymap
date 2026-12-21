import type { FloatScratchSpec } from '../../../../@types/rendering/resources/FloatScratchSpec';
import type { KeyedSpec } from '../../../../@types/rendering/resources/KeyedSpec';
import type { MapLayersSpec } from '../../../../@types/rendering/resources/MapLayersSpec';
import type { MeshBuffersSpec } from '../../../../@types/rendering/resources/MeshBuffersSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';

/**
 * The textured sphere's resources: the shared mesh, and per body (keyed by `TexturedBodyId`) its
 * own map layers and uniform buffer, made when the body is first touched. Own buffers, so a
 * later body's draw in the same frame never races a `queue.writeBuffer` against the pending
 * `queue.submit`.
 */
export type TexturedBodyResourceSpecs = {
  readonly mesh: MeshBuffersSpec;
  /** Written and uploaded within one draw, so one serves every body. */
  readonly scratch: FloatScratchSpec;
  readonly bodies: KeyedSpec<{ maps: MapLayersSpec; uniforms: UniformBufferSpec }>;
};
