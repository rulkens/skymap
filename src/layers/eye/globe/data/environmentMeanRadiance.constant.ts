/**
 * The mean radiance every environment is exposed to: the analytic windows' own (eye/light.wesl),
 * so a switch keeps the eye's overall level. Key window 40 x 0.109 sr and fill 7.4 x 0.056 sr over
 * 4 pi, plus the dome's ~0.06: 0.35 + 0.03 + 0.06. An environment's `exposureScale` brings its
 * mean to 1; at 1 a sunlit sclera tone-maps to flat white and the night street to flat cream.
 */
export const ENVIRONMENT_MEAN_RADIANCE = 0.44;
