import type { EyeDrawFlags } from './subLayers/EyeDrawFlags';
import type { EyeEnvironment } from './EyeEnvironment';
import type { EyeView } from './EyeView';

/** The photoreal eye from outside, recorded into a pass its host has begun. */
export type EyeRenderer = {
  /** One call per frame: it rewrites the renderer's one uniform buffer. Without `flags` every
   * sub-layer draws as its table row's default says. `within` records what the host draws inside
   * the eye's tissue: after its opaque surfaces, before the see-through window's tissue blends over
   * it (`flags.tissueWindow`) and before its clear parts; the eye's group 0 is set again after. */
  readonly draw: (
    pass: GPURenderPassEncoder,
    view: EyeView,
    flags?: EyeDrawFlags,
    within?: (pass: GPURenderPassEncoder) => void,
  ) => void;
  /** The light the next draws use: an environment turned by `rotationRad` about the eye's +y, or
   * null for the analytic windows. A new environment is uploaded once and the previous one's
   * texture destroyed; the same one again only turns it, so a host may call this every frame. */
  readonly setLight: (environment: EyeEnvironment | null, rotationRad: number) => void;
  /** True while a drawn sub-layer still fetches what it asked for on its first draw. */
  readonly loading: () => boolean;
  readonly destroy: () => void;
};
