// Converges persistence up to about 0.992 (0.99 takes 759 steps). At ~41 ms a step at the anchor box that is about 40 s of warm-up; above it the field ends short of settled, and persistence 1 never converges.
export const MAX_WARMUP_STEPS = 1000;
