/** The nerve sheath map's chart (`eye/nerve-sheath.json`, written with the map by
 * growScleraVessels.py; nerveSheathChart.py): u = angle round `axis` from `reference` / 2 pi + 0.5,
 * v = (t - rho - vRangeMm[0]) / span, t along the axis from `originMm`, rho off it. Eye mm. */
export type EyeNerveSheathChart = {
  readonly originMm: readonly [number, number, number];
  readonly axis: readonly [number, number, number];
  /** Unit, square to `axis`: where u = 0.5. */
  readonly reference: readonly [number, number, number];
  readonly vRangeMm: readonly [number, number];
  readonly size: readonly [number, number];
  /** Alpha decodes to relief as alpha * range, as the sclera map's does (its own range). */
  readonly reliefRangeMm: number;
  /** From the globe centre, mm: over this the sclera's wet sheen turns to the dura's matte. */
  readonly dryMm: readonly [number, number];
  /** The dura's roughness, Blender's (GGX alpha = its square). */
  readonly duraRoughness: number;
};
