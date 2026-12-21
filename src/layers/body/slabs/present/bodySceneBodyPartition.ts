/**
 * bodySceneBodyPartition — `sceneBodyPartition` bound to the body Layer's roster and its
 * texture residency. The `bodyTextureSpec` guard lives here because residency is
 * keyed by `BodyTextureId`: the cast below is only valid for registry ids.
 */

import type { PassState } from '../../../../@types/engine/frame/PassState';
import type { FrameView } from '../../../../@types/engine/frame/FrameView';
import type { SceneBodyPartition } from '../../../../@types/engine/frame/SceneBodyPartition';
import type { BodyTextureId } from '../../../../@types/data/BodyTextureId';
import type { BodyRuntime } from '../../@types/BodyRuntime';
import { bodyTextureSpec } from '../../textures/data/bodyTextureRegistry';
import { isBodyMapResident } from '../../textures/present/isBodyMapResident';
import { BODY_SCENE_BODY_IDS } from '../data/bodySceneBodyIds';
import { sceneBodyPartition } from '../../../../services/engine/frame/sceneBodyPartition';

export function bodySceneBodyPartition(
  state: PassState,
  ctx: FrameView,
  runtime: Pick<BodyRuntime, 'textureSlots' | 'atlasSlot'>,
): SceneBodyPartition {
  return sceneBodyPartition(
    state,
    ctx,
    BODY_SCENE_BODY_IDS,
    (bodyId) =>
      bodyTextureSpec(bodyId) !== null &&
      isBodyMapResident(runtime, bodyId as BodyTextureId, 'surface'),
  );
}
