import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import VS from '../../../../../services/gpu/shaders/milkyWay/field/dustPresent/vertex.wesl?static';
import FS from '../../../../../services/gpu/shaders/milkyWay/field/dustPresent/fragment.wesl?static';
import { DUST_MAP_READER_LAYOUT } from '../layouts/dustMapReaderLayout';

/** The JWST dust view: no blend, it is the only draw into a freshly cleared target. */
export function dustPresentPipeline(hdrFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'galaxy:dustPresentPipe',
    layout: [DUST_MAP_READER_LAYOUT],
    vertex: { module: VS, entryPoint: 'vs' },
    fragment: {
      module: FS,
      entryPoint: 'fs',
      targets: [{ format: hdrFormat }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
