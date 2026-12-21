/** One bloom pipeline: the stage's fragment shader and blend (see `BLOOM_STAGES`). */
export type BloomStage = 'bright' | 'downsample' | 'upsample' | 'fold' | 'band' | 'streak' | 'veil';
