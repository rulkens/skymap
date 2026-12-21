/**
 * volumeLevelsRenderer: the march's LEVELS debug twins (a field's "Colour by level" view), three
 * pipelines and no resources. Its own renderer so a pass asks for it only while a field shows
 * levels: a declared renderer compiles every spec, and the twins cost nothing until then.
 */

import type { VolumeFieldRendererOptions } from '../@types/VolumeFieldRendererOptions';
import type { VolumeLevelsRenderer } from '../@types/VolumeLevelsRenderer';
import { createRenderer } from '../../../createRenderer';
import { rendererDef } from '../../../rendererDef';
import { volumeMarchPipeline } from './pipelines/volumeMarchPipeline';

export function createVolumeLevelsRenderer(
  device: GPUDevice,
  { targetFormat }: VolumeFieldRendererOptions,
): VolumeLevelsRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'volumeLevels',
      pipelines: {
        march0: volumeMarchPipeline({ targetFormat, region: 0, levels: true }),
        march1: volumeMarchPipeline({ targetFormat, region: 1, levels: true }),
        march2: volumeMarchPipeline({ targetFormat, region: 2, levels: true }),
      },
      resources: {},
    }),
  );
}
