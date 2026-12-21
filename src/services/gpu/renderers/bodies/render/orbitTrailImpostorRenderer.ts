/**
 * orbitTrailImpostorRenderer: the debug overlay over the orbit ribbons, a pipeline and nothing
 * else. A pass declares it only while `debug.overlays['orbit-trail-impostor']` is on, so the
 * executor compiles it then and not before.
 */

import type { OrbitTrailImpostorRenderer } from '../@types/OrbitTrailImpostorRenderer';
import { createRenderer } from '../../../createRenderer';
import { rendererDef } from '../../../rendererDef';
import { orbitTrailImpostorPipeline } from './pipelines/orbitTrailImpostorPipeline';

export function createOrbitTrailImpostorRenderer(
  device: GPUDevice,
  targetFormat: GPUTextureFormat,
): OrbitTrailImpostorRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'orbitTrailImpostor',
      pipelines: { impostor: orbitTrailImpostorPipeline({ targetFormat }) },
      resources: {},
    }),
  );
}
