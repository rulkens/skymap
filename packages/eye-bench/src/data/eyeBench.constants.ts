
/** The model and its maps, git-ignored under data/raw/; the dev server serves them as files. */
export const EYE_BENCH_ASSETS = {
  glb: '/data/raw/eye/rloct/whole-eye-de98.glb',
  irisMap: '/data/raw/eye/iris/polar_relief.png',
  scleraMap: '/data/raw/eye/sclera/sclera_disc.png',
  /** `<id>.json` and `<id>.cube.f16` per environment (packages/eye-bench/scripts/README.md). */
  environments: '/data/raw/eye/env',
} as const;

/** The light choice that keeps the renderer's analytic windows instead of an environment. */
export const ANALYTIC_LIGHT = 'analytic';

/** Half the model's 24.49 mm outer length behind the cornea apex. */
export const EYE_CENTRE_MM = [0, 0, -12.25] as const;
/** The globe's outer radius plus a margin: what the near and far planes must keep in front. */
export const EYE_EXTENT_MM = 14;

/** How far a pan may carry the orbit target from the eye centre, per axis. */
export const BENCH_PAN_LIMIT_MM = 30;
/** From about 3 mm off the cornea to 300 mm. */
export const BENCH_DIST_MIN_MM = 15.25;
export const BENCH_DIST_MAX_MM = 300;
export const BENCH_PITCH_LIMIT_DEG = 89;

export const BENCH_FOV_Y_DEG = 30;
export const BENCH_SAMPLE_COUNT = 4;
export const BENCH_SCENE_FORMAT: GPUTextureFormat = 'rgba16float';
export const BENCH_DEPTH_FORMAT: GPUTextureFormat = 'depth24plus';
/** Linear radiance of the backdrop: a neutral near-black. */
export const BENCH_BACKGROUND: GPUColorDict = { r: 0.012, g: 0.012, b: 0.013, a: 1 };

/** The MCPM workbench's drag speed, so a drag feels the same in both tools. */
export const ORBIT_RAD_PER_PX = 0.005;
/** Pan rate per pixel and per mm of distance: the workbench's, screen-constant at any range. */
export const PAN_PER_DIST_PX = 0.0016;

/** Waits out a drag so `history.replaceState` (Safari rate-limits it) runs once it settles. */
export const URL_SYNC_DEBOUNCE_MS = 150;
/** The pass measurements reach the store this often at most, so the panel does not re-render per frame. */
export const MEASURE_PUSH_INTERVAL_MS = 250;
/** Smooths the frame time: one frame in this many weighs in. */
export const FRAME_SMOOTHING = 0.1;
