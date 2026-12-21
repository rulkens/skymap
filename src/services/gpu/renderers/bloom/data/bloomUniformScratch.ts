// The widest bloom uniform (the streak's) is 8 words. Each draw fills it and copies it to its
// slot in one call, so every renderer shares it.
export const BLOOM_UNIFORM_SCRATCH = new Float32Array(8);
