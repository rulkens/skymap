import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';

/** CHAIN_PATH_UM — the line the cone to ganglion chain follows through the retina, cell µm (the
 * frame of ganglion-chain.glb): the ganglion axon's far end (its dendrite mesh's farthest vertex),
 * then the sidecar's landmarks in order: the ganglion nucleus, the bipolar soma, the cone pedicle,
 * the modelled cone soma and the outer segment's tip. The tissue window opens round it
 * (`chainTissueWindow`); chainPathUm.parity.test.ts checks the landmarks against the sidecar. */
export const CHAIN_PATH_UM: readonly Readonly<Vec3>[] = [
  [61, 70.9, -17.3],
  [0, 0, 0],
  [-36.85, -50.79, -18.67],
  [-71.82, -87.13, -11.57],
  [-345.8, -104.16, 38.74],
  [-345.8, -208.94, 20.65],
];
