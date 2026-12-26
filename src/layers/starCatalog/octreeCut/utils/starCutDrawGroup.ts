import { bindGroup } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import type { StarCatalogRenderer } from '../../survey/@types/StarCatalogRenderer';
import type { StarSourceGpu } from '../../survey/@types/StarSourceGpu';
import type { OctreeDrawStream } from '../@types/OctreeDrawStream';
import type { StarCutGpu } from '../@types/StarCutGpu';
import { STAR_CUT_DRAW_LAYOUT } from '../render/layouts/starCutDrawLayout';
import { starCutStreams } from './starCutStreams';

/** `@group(1)` of the survey draws: one stream's list of one cut of a source (cached per buffer set). */
export function starCutDrawGroup(
  star: Pick<StarCatalogRenderer, 'device' | 'resources'>,
  { nodes }: StarSourceGpu,
  cut: StarCutGpu,
  stream: OctreeDrawStream,
): GPUBindGroup {
  return bindGroup(star.device, STAR_CUT_DRAW_LAYOUT, {
    cut: cut.uniforms,
    cutNodes: nodes,
    cutOpacity: cut.opacity,
    cutList: stream === 'leaf' ? cut.leafList : cut.aggList,
    cutStream: starCutStreams(star)[stream],
  });
}
