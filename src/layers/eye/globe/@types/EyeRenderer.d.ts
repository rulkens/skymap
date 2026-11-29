import type { EyeDrawFlags } from './subLayers/EyeDrawFlags';
import type { EyeEnvironment } from '../../../../@types/eye/EyeEnvironment';
import type { EyeView } from '../../../../@types/eye/EyeView';

/** The photoreal eye from outside, recorded into a pass its host has begun. */
export type EyeRenderer = {
  /** One call per frame: it rewrites the renderer's one uniform buffer. Without `flags` every
   * sub-layer draws as its table row's default says. */
  readonly draw: (pass: GPURenderPassEncoder, view: EyeView, flags?: EyeDrawFlags) => void;
  /** The light the next draws use: an environment turned by `rotationRad` about the eye's +y, or
   * null for the analytic windows. A new environment is uploaded once and the previous one's
   * texture destroyed; the same one again only turns it, so a host may call this every frame. */
  readonly setLight: (environment: EyeEnvironment | null, rotationRad: number) => void;
  /** True while a drawn sub-layer still fetches what it asked for on its first draw. */
  readonly loading: () => boolean;
  readonly destroy: () => void;
};
