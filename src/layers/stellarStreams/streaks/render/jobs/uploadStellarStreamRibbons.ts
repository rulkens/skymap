import type { JobFn } from '../../../../../@types/rendering/JobFn';
import type { StellarStreamMeta } from '../../../catalog/@types/StellarStreamMeta';
import type { StellarStreamsRibbonPickDef } from '../../@types/StellarStreamsRibbonPickDef';
import { writeVertices } from '../../../../../utils/gpu/writeVertices';
import { ensureBufferBytes } from '../../../../../services/gpu/resources/ensureBufferBytes';
import { stellarStreamRibbons } from '../../utils/stellarStreamRibbons';
import { STELLAR_STREAMS_RIBBON_PICK_VERTEX_LAYOUT } from '../layouts/stellarStreamsRibbonPickVertexLayout';

/** Build the ribbon segments from the meta's centrelines into the segment buffer. */
export const uploadStellarStreamRibbons: JobFn<
  StellarStreamsRibbonPickDef,
  [meta: readonly StellarStreamMeta[]],
  void
> = ({ device, resources }, meta) => {
  const layout = STELLAR_STREAMS_RIBBON_PICK_VERTEX_LAYOUT[0];
  const { columns, count } = stellarStreamRibbons(meta);
  const buffer = ensureBufferBytes(device, resources.segments, count * layout.arrayStride);
  writeVertices(device, buffer, layout, columns, count);
  return Promise.resolve();
};
