/**
 * bodyTextureSlots — the body Layer's `(bodyId, kind)` texture slots and their per-key
 * commit/release dispatch. `create` mints them once its renderers exist, so every sink
 * is the runtime's own non-null renderer; the asset rows hand these slots back to the
 * demand loop. Dispatch reads the structured `(entry.bodyId, entry.kind)` pair, never a
 * parse of the composite key.
 */

import { createAssetSlot } from '../../../../../packages/shared/src/services/loading/AssetSlot';
import { bodyTextureFetcher } from './bodyTextureFetcher';
import { ALL_BODY_TEXTURE_KEYS } from '../data/bodyTextureKeys';
import { hostBodyId } from '../present/hostBodyId';
import { bodyTextureSlotKey } from './bodyTextureSlotKey';
import { isTexturedBodyKey } from '../present/isTexturedBodyKey';
import { clearBodyMap } from '../../../../services/gpu/resources/clearBodyMap';
import { setAtmosphereRingTexture } from '../../atmosphere/utils/bundle/setAtmosphereRingTexture';
import { setBodyMap } from '../../../../services/gpu/resources/setBodyMap';
import { setBodyRingMap } from '../../../../services/gpu/resources/setBodyRingMap';
import { texturedBodyResourcesOf } from '../../spheres/utils/texturedBodyResourcesOf';
import { closeBitmap } from '../../../../utils/gpu/closeBitmap';

import type { AssetSlot } from '../../../../../packages/shared/src/@types/loading/AssetSlot';
import type { BodyTextureReq } from '../@types/BodyTextureReq';
import type { BodyTextureKey } from '../@types/BodyTextureKey';
import type { BodyTextureSlotKey } from '../../@types/BodyTextureSlotKey';
import type { TexturedBodyId } from '../../spheres/@types/TexturedBodyId';
import type { BodyTextureSinks } from '../@types/BodyTextureSinks';

/** Route a committed bitmap to every renderer that consumes `entry`. */
async function commitBodyTexture(
  sinks: BodyTextureSinks,
  entry: BodyTextureKey,
  bitmap: ImageBitmap,
): Promise<void> {
  if (entry.bodyId === 'earth') {
    await setBodyMap(
      sinks.earthRenderer.device,
      sinks.earthRenderer.resources.maps,
      entry.kind,
      bitmap,
    );
    // One cloud bitmap, two consumers: the surface pipeline (ring shadow + night
    // occlusion) and the translucent shell.
    if (entry.kind === 'clouds') {
      await setBodyMap(
        sinks.cloudShellRenderer.device,
        sinks.cloudShellRenderer.resources.maps,
        'clouds',
        bitmap,
      );
    }
  } else if (isTexturedBodyKey(entry.bodyId)) {
    await setBodyMap(
      sinks.texturedBodyRenderer.device,
      texturedBodyResourcesOf(sinks.texturedBodyRenderer, entry.bodyId).maps,
      entry.kind,
      bitmap,
    );
  } else {
    // One ring strip, three consumers: the ring-on-planet SHADOW (binding 3 of the host
    // sphere), the translucent OVERLAY, and the atmosphere shell's ring-in-front
    // occlusion (binding 4, so its over-blend can't darken a ring in front of it).
    const host = hostBodyId(entry.bodyId) as TexturedBodyId;
    setBodyRingMap(
      sinks.texturedBodyRenderer.device,
      texturedBodyResourcesOf(sinks.texturedBodyRenderer, host).maps,
      bitmap,
    );
    setBodyRingMap(sinks.ringRenderer.device, sinks.ringRenderer.resources.maps, bitmap);
    setAtmosphereRingTexture(sinks.atmosphereRenderer, hostBodyId(entry.bodyId), bitmap);
  }
}

/**
 * Free the resident texture on eviction (up to ~135 MB). Per-KIND: `surface` and
 * `normal` clamp to independent tiers, so evicting one must not destroy the sibling's
 * still-demanded texture. Ring strips stay resident: small, no clear surface.
 */
function releaseBodyTexture(sinks: BodyTextureSinks, entry: BodyTextureKey): void {
  if (entry.bodyId === 'earth') {
    clearBodyMap(sinks.earthRenderer.resources.maps, entry.kind);
    if (entry.kind === 'clouds') clearBodyMap(sinks.cloudShellRenderer.resources.maps, 'clouds');
  } else if (isTexturedBodyKey(entry.bodyId)) {
    clearBodyMap(
      texturedBodyResourcesOf(sinks.texturedBodyRenderer, entry.bodyId).maps,
      entry.kind,
    );
  }
}

export function createBodyTextureSlots(
  sinks: BodyTextureSinks,
): ReadonlyMap<BodyTextureSlotKey, AssetSlot<ImageBitmap, BodyTextureReq>> {
  const slots = new Map<BodyTextureSlotKey, AssetSlot<ImageBitmap, BodyTextureReq>>();
  for (const entry of ALL_BODY_TEXTURE_KEYS) {
    const key = bodyTextureSlotKey(entry.bodyId, entry.kind);
    const slot = createAssetSlot<ImageBitmap, BodyTextureReq>({
      name: `${key}-texture`,
      fetch: bodyTextureFetcher,
      // Sinks copy into their own textures, so the bitmap (up to 128 MiB at 8k) is closed;
      // the slot keeps the closed handle as its "resident" marker, which
      // ringsPass/cloudShellPass test for presence only.
      commit: async (bitmap) => {
        await commitBodyTexture(sinks, entry, bitmap);
        bitmap.close();
      },
      dispose: closeBitmap,
      onRelease: () => releaseBodyTexture(sinks, entry),
    });
    slots.set(key, slot);
  }
  return slots;
}
