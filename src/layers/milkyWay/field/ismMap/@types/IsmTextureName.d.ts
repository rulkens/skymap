/** The ISM map's GPU textures: the packed map, its two derived bakes, the fluid's working state and the orientation chain. */
export type IsmTextureName =
  | 'map'
  | 'dustBlur'
  | 'cartesian'
  | 'fluidStateA'
  | 'fluidStateB'
  | 'fluidVelocity'
  | 'fluidStarsVelocity'
  | 'armForcing'
  | 'orientation'
  | 'orientationFieldBlur'
  | 'orientationFieldSmooth'
  | 'orientationTensorRaw'
  | 'orientationTensorBlur'
  | 'orientationTensorFinal';
