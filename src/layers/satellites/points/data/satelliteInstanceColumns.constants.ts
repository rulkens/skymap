/** One record per field of `SATELLITE_INSTANCE_VERTEX_LAYOUT`; the catalog index and codes are u32 columns, not f32. */
export const SATELLITE_INSTANCE_COLUMNS = {
  posKm: { floats: 3 },
  velKmS: { floats: 3 },
  catalogIndex: { u32s: 1 },
  classCode: { u32s: 1 },
  profileCode: { u32s: 1 },
} as const;
