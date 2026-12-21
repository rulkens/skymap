/** One record per field of `ORBIT_TRAIL_VERTEX_LAYOUT` (`OrbitInstance` in `orbitTrail/io.wesl`): the numbers one trail takes in each column. */
export const ORBIT_TRAIL_COLUMNS = {
  ginv0: { floats: 4 },
  ginv1: { floats: 4 },
  ginv2: { floats: 4 },
  params: { floats: 4 },
  phase: { floats: 4 },
  cc: { floats: 4 },
  ac: { floats: 4 },
  bc: { floats: 4 },
  arc: { floats: 2 },
  occCentre: { floats: 4 },
  occMajor: { floats: 4 },
  occMinor: { floats: 4 },
} as const;
