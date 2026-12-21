/**
 * galaxyPickRenderer: the point-pick draw provider for the pick program. It records the galaxy
 * point-billboard draw into an already-begun r32uint pass, each fragment encoding
 * `(sourceCode << 26) | localIdx + 1` (`pickFragment.wesl`); it owns no pass, texture or readback.
 * Its uniform buffer is its own: the pick uploads the complete pick-shaped image, so the visual
 * pass's buffer is never touched and there is no two-writer corruption. Depth (`depth24plus`)
 * resolves overlapping billboards so the front-most wins, as it does visually.
 */

import type { GalaxyPickRenderer } from '../@types/GalaxyPickRenderer';
import type { GalaxyPickPipelineOptions } from '../@types/GalaxyPickPipelineOptions';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { scratch } from '../../../../services/gpu/resources/scratch';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { GALAXY_POINT_UNIFORM_LAYOUT } from '../data/galaxyPointUniformLayout';
import { galaxyPickPipeline } from './pipelines/galaxyPickPipeline';

export function createGalaxyPickRenderer(
  device: GPUDevice,
  opts: GalaxyPickPipelineOptions,
): GalaxyPickRenderer {
  const bytes = GALAXY_POINT_UNIFORM_LAYOUT.size;
  return createRenderer(
    device,
    rendererDef({
      label: 'galaxy-pick',
      specs: { pick: galaxyPickPipeline(opts) },
      resources: {
        uniforms: uniformBuffer('pick-uniform-buffer', bytes),
        scratch: scratch('pick-uniform-scratch', () => new Float32Array(bytes / 4)),
        // The shared vertex layout declares @group(1) FadeUniforms though the pick fragment never reads it.
        dummyFade: uniformBuffer('pick-dummy-fade', 16),
      },
    }),
  );
}
