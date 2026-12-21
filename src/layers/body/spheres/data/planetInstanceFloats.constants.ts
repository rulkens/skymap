/**
 * Float32 slots in the instance record: four `vec4` MVP columns, then `vec4`s of albedo,
 * sunDirLocal and camPosLocal (xyz + 1 pad each) = 28. `camPosLocal` is the analytic sphere
 * test's ray ORIGIN; the pipeline has no bind group, so it rides the record.
 */
export const PLANET_INSTANCE_FLOATS = 28;
