import type { BodyTextureId } from '../../../../@types/data/BodyTextureId';
import type { TextureKind } from '../../../../@types/data/TextureKind';
import type { BodyRuntime } from '../../@types/BodyRuntime';
import { bodyTextureSlotKey } from '../load/bodyTextureSlotKey';

/**
 * True iff `bodyId` has a map of `kind` to draw with, read from the asset slots (the
 * renderers hold GPU objects only). A committed slot counts; so does the atlas for
 * `surface`, whose placeholder tile seeds every body before its own map lands, so a
 * body reached early draws textured, not flat. `horizon` has no placeholder.
 */
export function isBodyMapResident(
  runtime: Pick<BodyRuntime, 'textureSlots' | 'atlasSlot'>,
  bodyId: BodyTextureId,
  kind: TextureKind,
): boolean {
  if (runtime.textureSlots.get(bodyTextureSlotKey(bodyId, kind))?.committed() != null) return true;
  return kind === 'surface' && runtime.atlasSlot.committed() !== null;
}
