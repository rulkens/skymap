import type { EarthRenderer } from '../@types/EarthRenderer';
import type { EarthRendererOptions } from '../@types/EarthRendererOptions';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { mapLayers } from '../../../../services/gpu/resources/mapLayers';
import { indexBuffer } from '../../../../services/gpu/resources/indexBuffer';
import { vertexBuffer } from '../../../../services/gpu/resources/vertexBuffer';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { scratch } from '../../../../services/gpu/resources/scratch';
import { EARTH_MAP_KINDS } from '../data/earthMapKinds.constants';
import { EARTH_MAP_SAMPLER } from './samplers/earthMapSampler';
import { EARTH_SURFACE_UNIFORMS } from './uniforms/earthSurfaceUniforms';
import { EARTH_LAYOUT } from './layouts/earthLayout';
import { earthPipeline } from './pipelines/earthPipeline';

/**
 * The textured Earth at true scale, drawn into the near-field foreground target.
 * @note A cube-sphere, not `uvSphereMesh`: a UV sphere's pole caps degenerate and pucker the map.
 * @note The mesh buffers start unallocated (nothing drawn) and is filled by `uploadEarthMesh` when
 * the `earthMesh` task lands; the seam-duplicated vertex count is only known once it is built.
 */
export function createEarthRenderer(device: GPUDevice, opts: EarthRendererOptions): EarthRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'earth',
      // A capture face mirrors winding (`viewFlipsWinding`), so both culls draw.
      pipelines: {
        back: earthPipeline({ ...opts, cullMode: 'back' }),
        front: earthPipeline({ ...opts, cullMode: 'front' }),
      },
      resources: {
        uniforms: uniformBuffer(EARTH_SURFACE_UNIFORMS.size),
        // One buffer per `EARTH_VERTEX_LAYOUT` slot; tangents (unit +u=east) feed the fragment's
        // tangent-space normal mapping.
        positions: vertexBuffer({ resizable: true }),
        uvs: vertexBuffer({ resizable: true }),
        tangents: vertexBuffer({ resizable: true }),
        indices: indexBuffer({ resizable: true }),
        maps: mapLayers({
          maps: EARTH_MAP_KINDS,
          layout: EARTH_LAYOUT,
          sampler: EARTH_MAP_SAMPLER,
        }),
      },
    }),
  );
}
