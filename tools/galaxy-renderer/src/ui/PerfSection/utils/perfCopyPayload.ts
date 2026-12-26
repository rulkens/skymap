import type { LodSettings } from '../../../../@types/engine/LodSettings';
import type { RenderSettings } from '../../../../@types/engine/RenderSettings';
import { PERF_SLIDER_GROUPS } from '../../../data/perfSliderGroups';

/** The section's copy payload, `{ lod: {...}, render: {...} }`: every table knob's current value, by bag. */
export function perfCopyPayload(
  lod: LodSettings,
  render: RenderSettings,
): { lod: Record<string, number>; render: Record<string, number> } {
  const payload = { lod: {} as Record<string, number>, render: {} as Record<string, number> };
  for (const { sliders } of PERF_SLIDER_GROUPS) {
    for (const spec of sliders) {
      payload[spec.bag][spec.key] = spec.bag === 'lod' ? lod[spec.key] : render[spec.key];
    }
  }
  return payload;
}
