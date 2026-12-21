/** Earth's atmosphere transmittance table and the two radii (km from Earth's centre) it was baked
 *  between: what `sampleTransmittanceToTop` in `atmosphere/scattering.wesl` needs to read it. */
export type EarthTransmittanceLut = {
  readonly texture: GPUTexture;
  readonly bottomKm: number;
  readonly topKm: number;
};
