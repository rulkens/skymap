/**
 * How a kind is framed on arrival and ringed while selected, as data: the generic
 * `arrivalFraming` and `selectionHaloOf` read it over the row's `positionMpc` + `radiusMpc`.
 */
export type SelectionFocus = {
  /** Share of the screen height the object's diameter fills on arrival, at any FOV. */
  readonly arrivalSize: number;
  readonly minDistanceMpc?: number;
  readonly maxDistanceMpc?: number;
  /** A volume the camera flies into rather than past (`flyPath` skips its pass-by offset). */
  readonly flyInto: boolean;
  /** The depth slab the halo ring (sized by `radiusMpc`) is drawn in; null = no halo. */
  readonly ring: 'near0' | 'cosmo' | null;
};
