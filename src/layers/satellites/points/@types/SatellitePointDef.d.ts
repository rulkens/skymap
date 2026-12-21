import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { ColumnsSpec } from '../../../../@types/rendering/resources/ColumnsSpec';
import type { ResizableBufferSpec } from '../../../../@types/rendering/resources/ResizableBufferSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';
import type { SATELLITE_INSTANCE_COLUMNS } from '../data/satelliteInstanceColumns.constants';

/**
 * The satellite dots: one pipeline, the frame's uniforms and occluders, the GPU profile table,
 * and the instance buffer under key `instances` once a sweep is uploaded (it grows, so it is a
 * registry entry, not a fixed buffer).
 */
export type SatellitePointDef = RendererDef<
  { dots: RenderPipelineSpec },
  {
    uniforms: UniformBufferSpec;

    /** Trail-occlusion block, written by `uploadTrailOcclusion` each draw. */
    occluders: UniformBufferSpec;

    /** The GPU profile table (colour, area, glint gain per code); `writeSatelliteProfiles` rewrites it when the colours change. */
    profiles: UniformBufferSpec;

    /** The sweep's satellite records; `uploadSatelliteSweep` replaces it with each sweep, `clearSatelliteSweep` empties it. */
    instances: ResizableBufferSpec;

    /** The sweep's records as one column per vertex field, packed here before upload; see `scratchColumns`. */
    columns: ColumnsSpec<typeof SATELLITE_INSTANCE_COLUMNS>;
  }
>;
