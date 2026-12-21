/**
 * earthRenderer: the true-scale textured Earth in the opaque near-field foreground target.
 * A cube-sphere (six level-0 `cubeSphereMesh` faces, one indexed mesh), not `uvSphereMesh`,
 * whose pole caps degenerate and pucker the equirectangular map. Its one uniform slot is
 * not dynamic: draw at most once per frame, or `queue.writeBuffer` races the pending submit.
 * The uniform layout is `lib/sphere.wesl`'s `EarthSurfaceUniforms` (`EARTH_SURFACE_UNIFORMS`).
 */

import type { EarthRenderer } from '../@types/EarthRenderer';
import type { EarthRendererOptions } from '../@types/EarthRendererOptions';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { mapLayers } from '../../../../services/gpu/resources/mapLayers';
import { meshBuffers } from '../../../../services/gpu/resources/meshBuffers';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { scratch } from '../../../../services/gpu/resources/scratch';
import { EARTH_CUBESPHERE_FACE_RESOLUTION } from '../data/earthCubesphereFaceResolution';
import { EARTH_MAP_KINDS } from '../data/earthMapKinds';
import { EARTH_MAP_SAMPLER } from '../data/earthMapSampler';
import { EARTH_SURFACE_UNIFORMS } from '../data/earthSurfaceUniforms';
import { concatCubeSphereFaces } from '../utils/concatCubeSphereFaces';
import { EARTH_LAYOUT } from './layouts/earthLayout';
import { earthPipeline } from './pipelines/earthPipeline';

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
        scratch: scratch('earth-scratch', { floats: EARTH_SURFACE_UNIFORMS.size / 4 }),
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
