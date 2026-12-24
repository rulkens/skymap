/**
 * starPointDistance — the two distances the star shaders dim a point by, WESL twins of
 * `lib/starPhotometry.wesl` (parity-tested).
 */

/** Where absolute magnitude is defined, 10 pc. */
export const D_REF_MPC = 1e-5;

/** Floor on the squared camera distance, (0.1 pc)²: every solar-system body sits inside it. */
export const MIN_D2_MPC2 = 1e-14;
