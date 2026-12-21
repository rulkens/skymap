import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { MeshBuffersSpec } from '../../../../@types/rendering/resources/MeshBuffersSpec';
import type { FloatScratchSpec } from '../../../../@types/rendering/resources/FloatScratchSpec';
import type { VertexBufferSpec } from '../../../../@types/rendering/resources/VertexBufferSpec';

/** The planet's definition: one pipeline, the proxy sphere, and one instance record per planet. */
export type PlanetDef = RendererDef<
  { planet: RenderPipelineSpec },
  {
    /** The proxy sphere's positions and indices. */
    mesh: MeshBuffersSpec<'positions'>;
    /** One record per planet, at its `SCENE_PLANETS` index. */
    instances: VertexBufferSpec;
    /** Instance column `mvp0` (MVP numbers 0-3), refilled by `drawPlanet` for its one record. */
    mvp0: FloatScratchSpec;
    /** Instance column `mvp1`. */
    mvp1: FloatScratchSpec;
    /** Instance column `mvp2`. */
    mvp2: FloatScratchSpec;
    /** Instance column `mvp3`. */
    mvp3: FloatScratchSpec;
    /** Instance column `albedo` (linear RGB, w stays 0). */
    albedo: FloatScratchSpec;
    /** Instance column `sunDir` (body-local, w stays 0). */
    sunDir: FloatScratchSpec;
    /** Instance column `camPos` (the analytic ray's origin, w stays 0). */
    camPos: FloatScratchSpec;
  }
>;
