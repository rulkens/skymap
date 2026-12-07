/** The lanes of one packed `FieldUniforms` header the census reads, as the renderer wrote them. `W`, `H` are the target size in texels. */
export type FieldCensusHeader = {
  eye: number[];
  right: number[];
  up: number[];
  fwd: number[];
  tl: number;
  tr: number;
  td: number;
  tu: number;
  exposure: number;
  W: number;
  H: number;
  fadeStart: number;
  fadeEnd: number;
  cap: number;
  cutFloor: number;
};
