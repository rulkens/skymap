import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import type { BodyRuntime } from '../../@types/BodyRuntime';

/**
 * `pass`, off for Earth's row until its mesh has committed. The globe draws nothing before then,
 * so its atmosphere, clouds and surface tiles must wait too, or a haze limb shows stars through
 * the disc and the globe pops in under it.
 */
export function holdUntilEarthMesh(runtime: BodyRuntime, pass: ContentPass): ContentPass {
  return {
    ...pass,
    enabled: (state, ctx, view, ...fade) =>
      !(
        view.slab.frame.kind === 'body-m' &&
        view.slab.frame.hostId === 'earth' &&
        runtime.earthMeshSlot.committed() === null
      ) && pass.enabled(state, ctx, view, ...fade),
  };
}
