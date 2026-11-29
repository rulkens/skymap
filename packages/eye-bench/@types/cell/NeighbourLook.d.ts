/** How the chain's neighbours draw (`NEIGHBOUR_LOOK`): the membrane film's overrides
 * (eyeBench/cell/membraneFragment.wesl), so they read as context, quieter than the chain. */
export type NeighbourLook = {
  /** The film's cover seen head-on; the chain's own membrane has 0.05. */
  readonly headOnCover: number;
  /** The share of the film's Fresnel reflection kept, 0 to 1. */
  readonly reflection: number;
  /** Above 0, the cover is `headOnCover * (1 - cos)^rimPower`: an outline only. */
  readonly rimPower: number;
};
