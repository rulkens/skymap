/**
 * sceneOccluderSpheres — the frame's opaque bodies (`sceneOccluderBodies`)
 * packed eye-relative in km for the orbit-trail conic fragment's segment test.
 * Capacity and the drop order over it are `selectOccluderSpheresKm`'s.
 */

import type { PassState } from '../../../@types/engine/frame/PassState';
import type { OccluderSpheres } from '../../../@types/rendering/OccluderSpheres';
import type { FrameView } from '../../../@types/engine/frame/FrameView';
import { selectOccluderSpheresKm } from '../../../utils/occlusion/selectOccluderSpheresKm';
import { OCCLUDER_SPHERE_BUFFERS } from './occluderSphereBuffers';
import { sceneOccluderBodies } from './sceneOccluderBodies';

export function sceneOccluderSpheres(state: PassState, ctx: FrameView): OccluderSpheres {
  return {
    count: selectOccluderSpheresKm(
      { occluders: sceneOccluderBodies(state, ctx), camPosMpc: ctx.drawCamPos },
      OCCLUDER_SPHERE_BUFFERS.spheresKm,
    ),
    ...OCCLUDER_SPHERE_BUFFERS,
  };
}
