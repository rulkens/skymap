/**
 * Arm, clump and cloud counts of the galaxy model. `GenUniforms` (generate.wesl) sizes its arrays
 * to match; `modelArrayCounts.test.ts` pins both sides. Literals, not read off the shader
 * layout, so CPU-side `describeGalaxy` stays importable from Node (the probe) without a `.wesl` import.
 */
export const MODEL_ARRAY_COUNTS = { arms: 8, clumps: 7, clouds: 34 } as const;
