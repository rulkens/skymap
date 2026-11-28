/** The iris front profile at rest: entry i holds z at radius INNER + i·STEP mm, out to the root.
 * `irisRemapTables` re-samples it per pupil into as many entries for the shader (BINS mirrored in
 * shaders/eye/optics.wesl, parity test). */
export const IRIS_PROFILE_BINS = 16;
export const IRIS_PROFILE_INNER_MM = 2.0;
export const IRIS_PROFILE_STEP_MM = 0.3;
