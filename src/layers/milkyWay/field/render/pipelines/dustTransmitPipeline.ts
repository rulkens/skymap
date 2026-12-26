import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { DUST_TRANSMIT_LAYER_COUNT } from '../../data/dustTransmitRow';
import VS from '../../../../../services/gpu/shaders/milkyWay/field/dustTransmit/vertex.wesl?static';
import FS from '../../../../../services/gpu/shaders/milkyWay/field/dustTransmit/fragment.wesl?static';
import { DUST_MAP_READER_LAYOUT } from '../layouts/dustMapReaderLayout';

/** A fullscreen triangle over the dust map, one attachment per layer of the transmit target. */
export function dustTransmitPipeline(dustMapFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'galaxy:dustTransmitPipe',
    layout: [DUST_MAP_READER_LAYOUT],
    vertex: { module: VS, entryPoint: 'vs' },
    fragment: {
      module: FS,
      entryPoint: 'fs',
      targets: Array.from({ length: DUST_TRANSMIT_LAYER_COUNT }, () => ({ format: dustMapFormat })),
    },
    primitive: { topology: 'triangle-list' },
  };
}
