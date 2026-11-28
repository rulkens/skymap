import type { EyeEnvironment } from '../../../../src/layers/eye/globe/@types/EyeEnvironment';
import type { EyeBenchGpu } from './EyeBenchGpu';

/** The mutable, non-serialisable side of the bench: what the store cannot hold. */
export type EyeBenchResources = {
  /** Set by Viewport before it announces itself; the load saga reads it. */
  canvas: HTMLCanvasElement | null;
  /** The parameter panel's element, set by App; its rectangle keeps the labels clear of it. */
  panel: HTMLElement | null;
  /** Set by the load saga; the frame loop draws once it is non-null. */
  gpu: EyeBenchGpu | null;
  /** The chosen environment once loaded; null for the analytic windows. The frame loop hands it on. */
  environment: EyeEnvironment | null;
  /** Resolved by the frame loop after each drawn frame (`window.__skymap.nextFrame`). */
  readonly frameWaiters: (() => void)[];
};
