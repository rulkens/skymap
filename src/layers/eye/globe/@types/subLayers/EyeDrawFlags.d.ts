import type { EyeCutEdge } from '../cutFace/EyeCutEdge';
import type { EyeTissueWindow } from '../tissueWindow/EyeTissueWindow';
import type { EyeSubLayerId } from './EyeSubLayerId';

/** What one eye draw includes; the renderer falls back to `EYE_SUB_LAYERS`' defaults. */
export type EyeDrawFlags = {
  readonly subLayers: Readonly<Record<EyeSubLayerId, boolean>>;
  /** The cut: eye-frame unit normal and offset (mm); the half where dot(normal, p) > offset is
   * removed and the inner walls show (shaders/eye/clip.wesl). Absent or all zero: no cut. */
  readonly clipPlane?: readonly [number, number, number, number];
  /** How the cut's edge reads; absent is rounded. */
  readonly cutEdge?: EyeCutEdge;
  /** Whether the cut's clear sections refract what lies behind them; absent is on. */
  readonly refraction?: boolean;
  /** Whether the iris relief shadows itself along the key light (shaders/eye/iris.wesl
   * `reliefVisibility`); absent is on. */
  readonly irisReliefShadows?: boolean;
  /** How far before their far ends the muscles, the optic nerve and the annulus dissolve, mm
   * (shaders/eye/clip.wesl `endFaded`); 0 draws them whole; absent is `EYE_END_FADE_MM`. */
  readonly endFadeMm?: number;
  /** Values for the muscle fragment's `override`s (shaders/eye/muscleFragment.wesl), by name; a
   * change rebuilds that one pipeline in the background. Absent keeps the shader's defaults. Every
   * name must be one the shader declares and uses, or the rebuild fails and the old look stays. */
  readonly muscleLook?: Readonly<Record<string, number>>;
  /** A see-through stretch of the retina, for a host that draws inside it (`EyeRenderer.draw`'s
   * `within`); absent, none. */
  readonly tissueWindow?: EyeTissueWindow;
};
