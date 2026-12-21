import type { EarthRenderer } from '../@types/EarthRenderer';
import type { EarthRendererOptions } from '../@types/EarthRendererOptions';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { mapLayers } from '../../../../services/gpu/resources/mapLayers';
import { meshBuffers } from '../../../../services/gpu/resources/meshBuffers';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { scratch } from '../../../../services/gpu/resources/scratch';
import { EARTH_CUBESPHERE_FACE_RESOLUTION } from '../data/earthCubesphereFaceResolution.constants';
import { EARTH_MAP_KINDS } from '../data/earthMapKinds.constants';
import { EARTH_MAP_SAMPLER } from './samplers/earthMapSampler';
import { EARTH_SURFACE_UNIFORMS } from './uniforms/earthSurfaceUniforms';
import { concatCubeSphereFaces } from '../utils/concatCubeSphereFaces';
import { EARTH_LAYOUT } from './layouts/earthLayout';
import { earthPipeline } from './pipelines/earthPipeline';

/**
 * The textured Earth at true scale, drawn into the near-field foreground target.
 * @note A cube-sphere, not `uvSphereMesh`: a UV sphere's pole caps degenerate and pucker the map.
 */
export function createEarthRenderer(device: GPUDevice, opts: EarthRendererOptions): EarthRenderer {
  const mesh = concatCubeSphereFaces(EARTH_CUBESPHERE_FACE_RESOLUTION);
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
        // Tangents (unit +u=east) feed the fragment's tangent-space normal mapping.
        mesh: meshBuffers({
          positions: mesh.positions,
          uvs: mesh.uvs,
          tangents: mesh.tangents,
          indices: mesh.indices,
        }),
        maps: mapLayers({
          maps: EARTH_MAP_KINDS,
          layout: EARTH_LAYOUT,
          sampler: EARTH_MAP_SAMPLER,
        }),
      },
    }),
  );
}
