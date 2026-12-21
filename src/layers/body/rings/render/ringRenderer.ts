/**
 * ringRenderer: the translucent planetary-ring renderer (Saturn's). A two-sided annulus in the
 * host's equatorial plane, textured by a radial alpha strip, with the planet's shadow cast on it
 * analytically (`ring/fragment.wesl`); the textured sphere casts the ring's shadow ON the planet.
 * The geometry is a unit DISC (`annulusMesh` inner radius 0): `RingUniforms.innerRatio` punches
 * the hole per draw, so one geometry and pipeline serve any ring. Depth-TESTED against the
 * planet, no depth write; `cullMode: 'none'`.
 */

import type { RingRenderer } from '../@types/RingRenderer';
import type { RingRendererOptions } from '../@types/RingRendererOptions';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { mapLayers } from '../../../../services/gpu/resources/mapLayers';
import { meshBuffers } from '../../../../services/gpu/resources/meshBuffers';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { scratch } from '../../../../services/gpu/resources/scratch';
import { annulusMesh } from '../../../../utils/math/annulusMesh';
import { RING_DISC_SEGMENTS } from '../data/ringDiscSegments';
import { RING_MAP_KINDS } from '../data/ringMapKinds';
import { RING_MAP_SAMPLER } from '../data/ringMapSampler';
import { RING_UNIFORMS } from '../data/ringUniforms';
import { RING_LAYOUT } from './layouts/ringLayout';
import { ringPipeline } from './pipelines/ringPipeline';

export function createRingRenderer(device: GPUDevice, opts: RingRendererOptions): RingRenderer {
  const mesh = annulusMesh(RING_DISC_SEGMENTS, 0);
  return createRenderer(
    device,
    rendererDef({
      label: 'ring',
      specs: { ring: ringPipeline(opts) },
      resources: {
        uniforms: uniformBuffer('ring-uniform-buffer', RING_UNIFORMS.size),
        scratch: scratch('ring-scratch', { floats: RING_UNIFORMS.size / 4 }),
        mesh: meshBuffers('ring', [mesh.positions], mesh.indices),
        maps: mapLayers('ring', {
          maps: RING_MAP_KINDS,
          layout: RING_LAYOUT,
          sampler: RING_MAP_SAMPLER,
        }),
      },
    }),
  );
}
