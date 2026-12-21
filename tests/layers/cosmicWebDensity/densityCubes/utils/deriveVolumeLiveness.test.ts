/**
 * deriveVolumeLiveness (pure core) — the clamp and the `hasActiveVolumeFields` gate,
 * isolated from any state/settings/fade read. A stub renderer + plain closures
 * stand in for the
 * `PassState`/`FrameView` a Layer's wrapper (e.g. `deriveCosmicWebDensityLiveness`) reads.
 */

import { describe, it, expect } from 'vitest';

import { deriveVolumeLiveness } from '../../../../../src/layers/cosmicWebDensity/densityCubes/utils/deriveVolumeLiveness';
import { clampVolumeIntensity } from '../../../../../src/layers/cosmicWebDensity/densityCubes/utils/clampVolumeIntensity';
import type { VolumeFieldResident } from '../../../../../src/@types/rendering/VolumeFieldResident';
import type { VolumeFieldSettings } from '../../../../../src/@types/settings/VolumeFieldSettings';

type FieldId = 'mcpm';
const FIELD_ID: FieldId = 'mcpm';

/** A raw (unclamped) VolumeFieldSettings whose intensity is out of range. */
function rawSettings(over: Partial<VolumeFieldSettings> = {}): VolumeFieldSettings {
  return {
    enabled: true,
    intensity: 5, // deliberately > 1 so clampVolumeIntensity is observable
    contrast: 1,
    densityScale: 1,
    paletteId: 'viridis' as VolumeFieldSettings['paletteId'],
    trim: 0,
    exposure: 1,
    showLevels: false,
    ...over,
  };
}

/** One resident field, or none. */
function stubFields(hasField = true): VolumeFieldResident<FieldId>[] {
  return hasField
    ? [
        {
          id: FIELD_ID,
          volume: {} as never,
          contrastCenter: 0,
          envelope: { inner: 2, outer: 2 },
          region: null,
        },
      ]
    : [];
}

describe('deriveVolumeLiveness (pure core)', () => {
  it('returns null when no field is active (no loaded field)', () => {
    const fields = stubFields(false);
    expect(
      deriveVolumeLiveness(
        fields,
        () => rawSettings(),
        () => 1,
        () => null,
      ),
    ).toBeNull();
  });

  it('settingsOf clamps the raw row at the read edge', () => {
    const fields = stubFields();
    const liveness = deriveVolumeLiveness(
      fields,
      () => rawSettings({ intensity: 5 }),
      () => 1,
      () => null,
    )!;
    const clamped = liveness.settingsOf(FIELD_ID);
    // The raw intensity 5 is clamped through clampVolumeIntensity.
    expect(clamped.intensity).toBe(clampVolumeIntensity(5));
  });
});
