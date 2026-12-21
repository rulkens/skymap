import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../../@types/rendering/RendererDef';
import type { MeshBuffersSpec } from '../../../../../@types/rendering/resources/MeshBuffersSpec';
import type { SamplerSpec } from '../../../../../@types/rendering/resources/SamplerSpec';
import type { ResizableBufferSpec } from '../../../../../@types/rendering/resources/ResizableBufferSpec';
import type { BytesScratchSpec } from '../../../../../@types/rendering/resources/BytesScratchSpec';
import type { TextureSpec } from '../../../../../@types/rendering/resources/TextureSpec';
import type { UniformBufferSpec } from '../../../../../@types/rendering/resources/UniformBufferSpec';

/**
 * The surface patches' definition: both culls of every shader variant, and the draw's fixed
 * resources (uniforms, patch records, the shared template indices, samplers, stand-ins for the
 * horizon atlas and the mesh-shadow array).
 */
export type SurfaceTileDef = RendererDef<
  {
    bareBack: RenderPipelineSpec;
    bareFront: RenderPipelineSpec;
    earthBack: RenderPipelineSpec;
    earthFront: RenderPipelineSpec;
  },
  {
    uniforms: UniformBufferSpec;

    /** Per-tile patch records; `drawSurfaceTiles` rewrites it each draw and `ensureBufferBytes` grows it past the initial capacity. */
    patches: ResizableBufferSpec;
    /** The triangle indices of one tile's grid; every tile reuses them, and positions come from the patch record. */
    indices: MeshBuffersSpec;
    baseSampler: SamplerSpec;
    atlasSampler: SamplerSpec;

    /** 1x1 texture bound while a body has no horizon atlas, so the shared layout stays complete. */
    horizonStandIn: TextureSpec;

    /** Mesh shadow casters of the frame, written by `drawSurfaceTiles` each draw. */
    meshShadowCasters: UniformBufferSpec;
    meshShadowSampler: SamplerSpec;
    /** All zeros, never written: uploaded as the casters while no mesh casts a shadow. */
    noMeshCasters: BytesScratchSpec;

    /** Depth stand-in bound while no mesh casts a shadow, so the shared layout stays complete. */
    meshShadowStandIn: TextureSpec;
  }
>;
