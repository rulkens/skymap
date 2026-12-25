import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import type { BodyRuntime } from '../../@types/BodyRuntime';
import { SCENE_EARTH } from '../../../../data/bodies/sceneEarth';
import { isBodyResolved } from '../../../../utils/scene/isBodyResolved';
import { sceneBodyStates } from '../../../../services/engine/frame/sceneBodyStates';

/**
 * `pass`, off for Earth's row while the globe draws nothing: until its mesh has committed, and
 * while Earth is small enough to be a glint. Its atmosphere, clouds and surface tiles must wait
 * too, or a haze limb shows stars through the disc and the globe pops in under it.
 */
export function holdUntilEarthMesh(runtime: BodyRuntime, pass: ContentPass): ContentPass {
  return {
    ...pass,
    enabled: (props) =>
      !(
        props.view.slab.frame.kind === 'body-m' &&
        props.view.slab.frame.hostId === 'earth' &&
        (runtime.earthMeshSlot.committed() === null ||
          !isBodyResolved(
            {
              body: SCENE_EARTH,
              positionMpc: sceneBodyStates(props.state, props.ctx).get(SCENE_EARTH.id)!.positionMpc,
            },
            props.ctx.drawCamPos,
            props.ctx.drawPxPerRad,
          ))
      ) && pass.enabled(props),
  };
}
