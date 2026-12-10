// Persistence near 1 needs thousands of steps (0.99 takes 759) and 1 never converges; the cap bounds the GPU time the warm-up can take (the old slider topped out here).
export const MAX_WARMUP_STEPS = 200;
