import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { MapLayersSpec } from '../../../../@types/rendering/resources/MapLayersSpec';
import type { MeshBuffersSpec } from '../../../../@types/rendering/resources/MeshBuffersSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';

/** The Earth renderer's pipelines and GPU resources, by name; `createEarthRenderer` builds it. */
export type EarthDef = RendererDef<
  {
    /** For a normal view. */
    back: RenderPipelineSpec;
    /** For a mirrored view (a capture face), whose winding is flipped. */
    front: RenderPipelineSpec;
  },
  {
    uniforms: UniformBufferSpec;
    /** The globe's sphere: positions, uvs, tangents and triangle indices. */
    mesh: MeshBuffersSpec;
    /** Surface, material, night, normal, cloud and horizon maps; each is swapped in by `setBodyMap` once it loads. */
    maps: MapLayersSpec;
  }
>;
