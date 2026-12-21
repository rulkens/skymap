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
import { EARTH_MAP_SAMPLER } from '../data/earthMapSampler.constants';
import { EARTH_SURFACE_UNIFORMS } from '../data/earthSurfaceUniforms.constants';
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
      specs: {
        back: earthPipeline({ ...opts, cullMode: 'back' }),
        front: earthPipeline({ ...opts, cullMode: 'front' }),
      },
      resources: {
        uniforms: uniformBuffer('earth-uniform-buffer', EARTH_SURFACE_UNIFORMS.size),
        // Tangents (unit +u=east) feed the fragment's tangent-space normal mapping.
        mesh: meshBuffers('earth', [mesh.positions, mesh.uvs, mesh.tangents], mesh.indices),
        maps: mapLayers('earth', {
          maps: EARTH_MAP_KINDS,
          layout: EARTH_LAYOUT,
          sampler: EARTH_MAP_SAMPLER,
        }),
      },
    }),
  );
}
