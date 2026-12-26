/** One record per field of `PROCEDURAL_DISK_VERTEX_LAYOUT`; the pick id is a u32 column because it does not survive an f32. */
export const PROCEDURAL_DISK_COLUMNS = {
  posSize: { floats: 4 },
  orientation: { floats: 2 },
  pickId: { u32s: 1 },
  extras: { floats: 4 },
} as const;
