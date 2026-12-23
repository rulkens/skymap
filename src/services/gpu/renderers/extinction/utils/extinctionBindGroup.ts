import type { Resourced } from '../../../../../@types/rendering/Resourced';
import type { ExtinctionSettings } from '../../../../../@types/settings/ExtinctionSettings';
import type { ExtinctionDef } from '../@types/ExtinctionDef';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { dustExtinctionRgb } from '../../../../../utils/rendering/dustExtinctionRgb';
import { stretchExtinctionChroma } from '../../../../../utils/rendering/stretchExtinctionChroma';
import { EXTINCTION_LAYOUT } from '../../../bindGroupLayouts/extinction';

/**
 * The extinction group for a pass's `sampled` extinction row: the row where its view wrote it, the
 * τ = 0 placeholder where it reads null (a capture face, the glow and density views). The law is
 * frame-wide, so one kRgb buffer serves every view; it is rewritten only when kRgb moves. The group
 * is cached per row view by `bindGroup`, so a reallocated row gets a fresh one.
 */
export function extinctionBindGroup(
  extinction: Resourced<ExtinctionDef>,
  row: GPUTextureView | null,
  { rv, redness }: ExtinctionSettings,
): GPUBindGroup {
  const { device, resources } = extinction;
  // The same derivation as the Milky Way field's extinction lane (deriveDustHeaderLanes).
  const kRgb = stretchExtinctionChroma(dustExtinctionRgb(rv), redness);
  const written = resources.kRgbWritten;
  if (kRgb.some((k, i) => Math.fround(k) !== written[i])) {
    written.set(kRgb);
    device.queue.writeBuffer(resources.kRgb, 0, written);
  }
  return bindGroup(device, EXTINCTION_LAYOUT, {
    extinctionRow: row ?? resources.placeholder,
    extinctionKRgb: resources.kRgb,
  });
}
