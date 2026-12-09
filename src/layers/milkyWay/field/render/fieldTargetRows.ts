/**
 * FIELD_TARGET_ROWS — one `mw-field-*` render-target row per app field target,
 * sized by the live divisor and held only while the field part draws, so the
 * default `'v1'` renderer allocates nothing for the field. The field passes
 * clear these themselves: a compute's writes are invisible to `touched`. The
 * dust transmit row rides the dust map's divisor, so the two stay one size.
 */
import type { AppFieldTargetId } from '../@types/AppFieldTargetId';
import type { RenderTargetSpec } from '../../../../@types/engine/frame/RenderTargetSpec';
import { HDR_TARGET_FORMAT } from '../../../../data/renderTargetFormats';
import { APP_FIELD_TARGET_IDS } from '../data/appFieldTargetIds';
import { DUST_TRANSMIT_LAYER_COUNT, DUST_TRANSMIT_ROW_ID } from '../data/dustTransmitRow';
import { DUST_MAP_FORMAT } from '../host/data/dustMapFormat';
import { selectMilkyWayParts } from '../../state/milkyWay/selectors';
import { fieldTargetRowId } from '../utils/fieldTargetRowId';

const row = (
  id: string,
  format: GPUTextureFormat,
  divisor: AppFieldTargetId,
  layers?: number,
): RenderTargetSpec => ({
  id,
  format,
  depth: null,
  scale: (s) => s.settings.milkyWay.field.divisors[divisor],
  clearValue: { r: 0, g: 0, b: 0, a: 0 },
  allocateWhen: (s) => selectMilkyWayParts(s.settings.milkyWay).field,
  ...(layers === undefined ? {} : { layers }),
});

export const FIELD_TARGET_ROWS: readonly RenderTargetSpec[] = [
  ...APP_FIELD_TARGET_IDS.map((id) =>
    row(fieldTargetRowId(id), id === 'dustMap' ? DUST_MAP_FORMAT : HDR_TARGET_FORMAT, id),
  ),
  row(DUST_TRANSMIT_ROW_ID, DUST_MAP_FORMAT, 'dustMap', DUST_TRANSMIT_LAYER_COUNT),
];
