import type { BarCandidate } from '../../../@types/matcher/BarCandidate';
import type { DiscRing } from '../../../@types/matcher/DiscRing';
import { BAR_END_SHARE, BAR_MAX_RADIUS, BAR_PHASE_TOLERANCE } from './discFinder.constants';

/** Crest-angle difference of a two-fold mode, in (-π/2, π/2]. */
const turn = (a: number, b: number): number => Math.atan(Math.tan(a - b));

/**
 * A bar shows in the deprojected disc as a run of rings whose m=2 crest stays at one angle; it
 * ends where the amplitude falls or the angle turns away (into the arms).
 */
export function findBar(rings: readonly DiscRing[]): BarCandidate {
  const n = rings.length;
  const amplitude = rings.map((ring) => ring.amplitude[1]!);
  const phase = rings.map((ring) => ring.phase[1]!);
  const run = (seed: number): [number, number] => {
    const holds = (i: number) =>
      Math.abs(turn(phase[i]!, phase[seed]!)) < BAR_PHASE_TOLERANCE &&
      amplitude[i]! > BAR_END_SHARE * amplitude[seed]!;
    let low = seed;
    let high = seed;
    while (low > 0 && holds(low - 1)) low--;
    while (high < n - 1 && holds(high + 1)) high++;
    return [low, high];
  };
  // A bar's run is long in ln radius as well as strong; a lone arm crossing is not.
  let peak = 0;
  let best = -1;
  for (let i = 0; i < n; i++) {
    if (rings[i]!.radius > BAR_MAX_RADIUS) break;
    const [low, high] = run(i);
    const span = Math.min(1.2, Math.log(rings[high]!.radius / rings[low]!.radius));
    const score = amplitude[i]! * (0.3 + span);
    if (score > best) {
      best = score;
      peak = i;
    }
  }
  const [low, high] = run(peak);
  const angle = phase[peak]!;
  let variance = 0;
  for (let i = low; i <= high; i++) variance += turn(phase[i]!, angle) ** 2;
  const length = rings[high]!.radius;
  let after = 1;
  for (let i = high + 1; i < n && rings[i]!.radius < 1.6 * length; i++)
    after = Math.min(
      after,
      (amplitude[i]! * Math.max(0, Math.cos(2 * turn(phase[i]!, angle)))) / amplitude[peak]!,
    );

  // Width: how far across the bar the light stays above what it is most of the way along it.
  const at = (ring: DiscRing, t: number) => {
    const count = ring.samples.length;
    const k = (((Math.round((t / (2 * Math.PI)) * count) % count) + count) % count) | 0;
    return (ring.samples[k]! + ring.samples[(k + count / 2) % count]!) / 2;
  };
  const along = 0.7 * length;
  const probe = rings.reduce((near, ring) =>
    Math.abs(ring.radius - along) < Math.abs(near.radius - along) ? ring : near,
  );
  const level = at(probe, angle);
  let across = probe.radius;
  for (const ring of rings) {
    if (ring.radius > probe.radius) break;
    if (at(ring, angle + Math.PI / 2) < level) {
      across = ring.radius;
      break;
    }
  }
  const width = across / probe.radius;
  // A bar is straight and nearly level along itself and drops at its end; an exponential
  // disc seen as an oval only fades.
  const light = (share: number, turned = 0): number => {
    const radius = Math.min(1, share * length);
    const ring = rings.reduce((near, r) =>
      Math.abs(r.radius - radius) < Math.abs(near.radius - radius) ? r : near,
    );
    return at(ring, angle + turned) + 1e-4;
  };
  return {
    ellipse: { x: 0, y: 0, a: length, b: length * Math.min(1, width), angle },
    strength: amplitude[peak]!,
    twist: Math.sqrt(variance / (high - low + 1)),
    boxiness: rings[peak]!.amplitude[3]!,
    after,
    elongation: 1 - Math.min(1, width),
    minorness: -Math.cos(2 * angle),
    contrast: Math.log(light(0.7) / light(0.7, Math.PI / 2)),
    flatness: Math.log(light(0.8) / light(0.35)),
    cutoff: Math.log(light(1.3) / light(0.8)),
    reach: Math.log(length / rings[low]!.radius),
  };
}
