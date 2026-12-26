/** The probe's CPU copies of a placement's output: the records written into the field buffers, and the mass or flux weight beside them. */
export type PlacementStagingName =
  | 'dust'
  | 'dustMass'
  | 'armCloud'
  | 'armCloudFlux'
  | 'spurCloud'
  | 'spurCloudFlux'
  | 'digVeil';
