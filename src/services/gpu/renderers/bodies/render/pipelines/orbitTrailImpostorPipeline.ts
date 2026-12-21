/** orbitTrailImpostorPipeline: the `orbit-trail-impostor` debug overlay, the ribbon with a constant-colour fragment. */

import type { RenderPipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { OrbitTrailPipelineOptions } from '../../@types/OrbitTrailPipelineOptions';
import { orbitTrailPipeline } from './orbitTrailPipeline';

export function orbitTrailImpostorPipeline(opts: OrbitTrailPipelineOptions): RenderPipelineSpec {
  const ribbon = orbitTrailPipeline(opts);
  return {
    ...ribbon,
    label: 'orbit-trail-debug-ribbon-pipeline',
    fragment: { ...ribbon.fragment!, entryPoint: 'fsImpostorRibbon' },
  };
}
