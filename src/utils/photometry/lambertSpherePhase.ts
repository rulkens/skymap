/**
 * A Lambert sphere's light at phase angle α as a fraction of full phase:
 * ((π - α) cos α + sin α) / π. The satellites' `lambertPhase` is the WESL form.
 */
export function lambertSpherePhase(cosPhase: number): number {
  const alpha = Math.acos(Math.min(1, Math.max(-1, cosPhase)));
  const phase = ((Math.PI - alpha) * Math.cos(alpha) + Math.sin(alpha)) / Math.PI;
  // Rounding leaves ~1e-17 at exact new phase; an unlit body is no light at all.
  return phase > 1e-9 ? phase : 0;
}
