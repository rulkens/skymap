import type { EyeEnvironment } from './EyeEnvironment';
import type { EyeView } from './EyeView';

/** The photoreal eye from outside, recorded into a pass its host has begun. */
export type EyeRenderer = {
  /** One call per frame: it rewrites the renderer's one uniform buffer. */
  readonly draw: (pass: GPURenderPassEncoder, view: EyeView) => void;
  /** The light the next draws use: an environment turned by `rotationRad` about the eye's +y, or
   * null for the analytic windows. A new environment is uploaded once and the previous one's
   * texture destroyed; the same one again only turns it, so a host may call this every frame. */
  readonly setLight: (environment: EyeEnvironment | null, rotationRad: number) => void;
  readonly destroy: () => void;
};
