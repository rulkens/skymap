/** One uniform buffer of `bytes` bytes per view slot (`VIEW_SLOT_COUNT`), so a capture sweep's several draws before one submit never share bytes. */
export type UniformRingSpec = {
  readonly kind: 'uniformRing';
  readonly label: string;
  readonly bytes: number;
};
