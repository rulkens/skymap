/**
 * redLineProfile — the relative brightness of atomic oxygen's 630.0 nm red line by height, peak 1.
 * The emitting state lives about 110 s, so below roughly 200 km collisions empty it before it can
 * shine and the layer sits far above the green. The peak height follows Solomon, Hays & Abreu
 * 1988 (JGR 93, 9867, doi:10.1029/JA093iA09p09867: brightest near 220 km, as later papers quote
 * it; models put it between 200 and 270 km). The SHAPE is a Chapman layer fitted by eye to that
 * peak and to a storm-time profile falling to a tenth near 410 km (Ebihara et al. 2017, as
 * quoted): it is not a published profile, and neither paper was read in full.
 */

const PEAK_KM = 230;
const SCALE_HEIGHT_KM = 55;

export function redLineProfile(heightKm: number): number {
  const reduced = (heightKm - PEAK_KM) / SCALE_HEIGHT_KM;
  return Math.exp(1 - reduced - Math.exp(-reduced));
}
