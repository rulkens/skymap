/**
 * MilkyWayRenderer — which Milky Way draws: the v1 sprite cloud or the v2
 * analytic field. Never both: they are two renderings of one galaxy, so
 * summing them double-counts its light.
 */
export type MilkyWayRenderer = 'v1' | 'v2';
