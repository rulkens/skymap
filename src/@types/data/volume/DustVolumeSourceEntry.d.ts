import type { SourceEntryBase } from '../SourceEntryBase';
import type { VolumeFieldDefaults } from './VolumeFieldDefaults';

/**
 * The interstellar dust row of the APP_SOURCE_REGISTRY: one `volume-pyramid/v2/` field that both
 * the extinction march and the glow read. `VolumeFieldDefaults` is the glow's look; the extinction
 * reads the raw density, so none of it applies there.
 */
export type DustVolumeSourceEntry = SourceEntryBase &
  VolumeFieldDefaults & {
    readonly type: 'dustVolume';
    /** Stem of the pyramid's files: the sidecar `<stem>.json`, its levels and its brick archives. */
    readonly binBaseName: string;
    /** The decoded value where the populated range ends: the glow divides by it before the clamp
     *  to 1, so contrast, trim, palette and exposure span the clouds rather than the native peak. */
    readonly valueCeiling: number;
  };
