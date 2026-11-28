import type { EyeSubLayerId } from '../subLayers/EyeSubLayerId';

/** One tissue of the meridian tissue map (`eye/tissue-map.png`), at its id's index of `EYE_TISSUES`. */
export type EyeTissue = {
  /** The generator's key (`tissueRegions.py` TISSUES), pinned by a parity test. */
  readonly key: string;
  /** Linear matte albedo of its cut face; null where the cut opens onto the hollow eye (fluids,
   * outside, the zonule's sparse fibres). */
  readonly albedo: readonly [number, number, number] | null;
  /** The sub-layer whose toggle shows its face; null with no albedo. */
  readonly subLayer: EyeSubLayerId | null;
};
