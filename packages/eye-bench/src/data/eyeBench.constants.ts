import type { EyeRendererOptions } from '../../../../src/layers/eye/globe/@types/EyeRendererOptions';

/** The light choice that keeps the renderer's analytic windows instead of an environment. */
export const ANALYTIC_LIGHT = 'analytic';

/** Half the model's 24.49 mm outer length behind the cornea apex. */
export const EYE_CENTRE_MM = [0, 0, -12.25] as const;
/** The globe's outer radius: its centre lies half the outer length behind the cornea apex. */
export const GLOBE_RADIUS_MM = -EYE_CENTRE_MM[2];
/** The model's reach from the eye centre plus a margin: what the near and far planes must keep in
 * front. The optic nerve and the muscles run back to the orbit's apex, about 37 mm out. */
export const EYE_EXTENT_MM = 40;
/** How far under the sclera's outer surface a sight line meets the opaque shell, mm: under half the
 * 0.65 mm the retina and the ciliary body keep from that surface at least (whole-eye.glb), so an
 * anchor on either lies on its own side of the shell. */
export const SIGHT_SHELL_INSET_MM = 0.3;
/** The sight line's step through the globe, mm: well under the inset, so no crossing is missed. */
export const SIGHT_STEP_MM = 0.1;
/** How far the cut slides from the eye centre along its axis: just past the globe's 12.25 mm. */
export const BENCH_CUT_REACH_MM = 13;

/** A rectus belly's girth, mm (muscleFragment.wesl: fascicles ~0.8 mm wide, 30 round): turns the
 * Muscle section's widths into the shader's counts round the section. */
export const MUSCLE_SECTION_ROUND_MM = 24;

/** How far a pan may carry the orbit target from the eye centre, per axis. */
export const BENCH_PAN_LIMIT_MM = 30;
/** The body arm's wheel, from 0.02 mm off the orbit target (0.02 µm in the cell scene) to 300 mm;
 * a pose itself may come nearer (`BENCH_POSE_DIST_MIN_MM`), as a turntable's does. */
export const BENCH_DIST_MIN_MM = 0.02;
export const BENCH_DIST_MAX_MM = 300;
export const BENCH_PITCH_LIMIT_DEG = 89;

export const BENCH_FOV_Y_DEG = 30;
export const BENCH_SAMPLE_COUNT = 4;
export const BENCH_SCENE_FORMAT: GPUTextureFormat = 'rgba16float';
export const BENCH_DEPTH_FORMAT: GPUTextureFormat = 'depth24plus';
/** The scene pass as the eye and the cells draw into it. */
export const BENCH_RENDERER_OPTIONS: EyeRendererOptions = {
  colorFormat: BENCH_SCENE_FORMAT,
  depthFormat: BENCH_DEPTH_FORMAT,
  sampleCount: BENCH_SAMPLE_COUNT,
  reversedZ: false,
};
/** Linear radiance of the backdrop: a neutral near-black. */
export const BENCH_BACKGROUND: GPUColorDict = { r: 0.012, g: 0.012, b: 0.013, a: 1 };

/** The MCPM workbench's drag speed, so a drag feels the same in both tools. */
export const ORBIT_RAD_PER_PX = 0.005;
/** Pan rate per pixel and per mm of distance: the workbench's, screen-constant at any range. */
export const PAN_PER_DIST_PX = 0.0016;

/** Waits out a drag so `history.replaceState` (Safari rate-limits it) runs once it settles. */
export const URL_SYNC_DEBOUNCE_MS = 150;
/** The frame's passes the app's GPU timing service times, in draw order: one query set holds them all. */
export const BENCH_TIMED_SLOTS = ['scene', 'bloom', 'present'] as const;
/** Spans each pass's average is taken over: one second at 60 fps. */
export const PASS_WINDOW_FRAMES = 60;
/** Service frames a pass may go unreported before its row reads empty (bloom switched off). */
export const PASS_STALE_FRAMES = 30;
/** The pass measurements reach the store this often at most, so the panel does not re-render per frame. */
export const MEASURE_PUSH_INTERVAL_MS = 250;
/** Smooths the frame time: one frame in this many weighs in. */
export const FRAME_SMOOTHING = 0.1;
