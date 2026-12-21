/**
 * GalaxyPointVertexLayout — byte layout contract (exempt from the comment
 * budget: the tables are the source of truth shared with the WGSL).
 *
 * The per-instance vertex record and the pick uniform buffer must agree across
 * `galaxyPointRenderer`'s packing, the `galaxyPickRenderer` pipeline and the
 * `points/*.wesl` shaders: a mismatch either fails pipeline creation or silently
 * reads garbage. Neutral home so neither renderer owns the truth.
 *
 * @module
 */

/**
 * 4-byte slots per catalog point.  Matches `PerVertex` in `points/io.wesl`:
 *
 *   [x, y, z, magnitude, colorIndex,
 *    axisRatio (sign bit = isFallback flag),
 *    paCos, paSin, radiusMpc (sign bit = diameterIsFallback),
 *    angularWeight, absMag, sbAmp]
 *
 * Every slot is f32.  Identity comes from
 * `(sourceCode << 26) | instance_index` in the shader.  paCos/paSin and absMag
 * are baked at upload so the vertex stage skips the trig and log10+sqrt.
 */
export const SLOTS_PER_GALAXY_POINT = 12;

/** Byte stride between per-instance records; point and pick pipelines both declare it. */
export const POINT_STRIDE = SLOTS_PER_GALAXY_POINT * 4;

/** Slot 5: galaxy b/a ratio.  `abs(axisRatio)` for the ellipse mask; sign bit flags a fallback orientation. */
const AXIS_RATIO_BYTE_OFFSET = 20;

/** Slots 6/7: cos/sin of the negated east-of-north position angle, forwarded as `ellipse.xy`. */
const PA_COS_SIN_BYTE_OFFSET = 24;

/**
 * Slot 8: padded billboard radius in Mpc, `max(diameterKpc, 30) * 2 / 1000`
 * (4× thumbnail-footprint padding and the missing-diameter floor).  Sign bit
 * flags a fallback diameter; the shader takes `abs()`.
 */
const RADIUS_MPC_BYTE_OFFSET = 32;

/** Slot 9: build-time angular weight (SKMP byte 55, decoded to f32); per-vertex because it depends on HEALPix cell and distance shell. */
const ANGULAR_WEIGHT_BYTE_OFFSET = 36;

/** Slot 10: absolute magnitude from the offset-normalised apparent magnitude (slot 3); the Malmquist mode-1 gate compares it to `u.absMagLimit`. */
const ABS_MAG_BYTE_OFFSET = 40;

/** Slot 11: physical surface-brightness amplitude (see `derivePointRecord`'s `sbAmp`). */
const SB_AMP_BYTE_OFFSET = 44;

/**
 * Vertex attribute table, imported verbatim by `GalaxyPickRenderer`.
 *
 *   0  position (vec3<f32>)
 *   1  magnitude (f32)
 *   2  colorIndex (f32)
 *   3  axisRatio (sign bit = isFallback)
 *   4  paCosSin (vec2<f32>)
 *   5  radiusMpc (sign bit = diameterIsFallback)
 *   6  angularWeight
 *   7  absMag
 *   8  sbAmp
 */
export const GALAXY_POINT_VERTEX_ATTRIBUTES: readonly GPUVertexAttribute[] = [
  { shaderLocation: 0, offset: 0, format: 'float32x3' },
  { shaderLocation: 1, offset: 12, format: 'float32' },
  { shaderLocation: 2, offset: 16, format: 'float32' },
  { shaderLocation: 3, offset: AXIS_RATIO_BYTE_OFFSET, format: 'float32' },
  { shaderLocation: 4, offset: PA_COS_SIN_BYTE_OFFSET, format: 'float32x2' },
  { shaderLocation: 5, offset: RADIUS_MPC_BYTE_OFFSET, format: 'float32' },
  { shaderLocation: 6, offset: ANGULAR_WEIGHT_BYTE_OFFSET, format: 'float32' },
  { shaderLocation: 7, offset: ABS_MAG_BYTE_OFFSET, format: 'float32' },
  { shaderLocation: 8, offset: SB_AMP_BYTE_OFFSET, format: 'float32' },
];
