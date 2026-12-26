/** The CPU-readable copies the ISM chain stages: its two textures and the four small reductions. */
export type IsmStagingName =
  | 'map'
  | 'orientation'
  | 'ringMeans'
  | 'dustRenorm'
  | 'armCloudRenorm'
  | 'spurCloudRenorm';
