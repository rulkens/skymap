/**
 * constellationsSlot — factory for the true-3D constellation stick-figure layer.
 *
 * Carries the decoded `ConstellationsArtifact` (the asterism line segments +
 * label anchors, positions in parsecs) through the standard asset-slot
 * machinery. A singleton overlay, demand-loaded on the layer's master gate
 * (`settings.constellations.enabled`), mirroring `flow` / `filaments`.
 *
 * **Graceful degradation on error.** A failed fetch (404 / network) maps to
 * "feature off": the subscriber warns and the overlay stays empty, while the
 * rest of the app keeps working unchanged. The render wake is
 * `installSlotReadyWake`'s job, not the factory's; this subscriber only warns.
 */

import { createAssetSlot } from '../../../../../packages/shared/src/services/loading/AssetSlot';
import { constellationsFetcher } from './constellationsFetcher';
import type { AssetSlot } from '../../../../../packages/shared/src/@types/loading/AssetSlot';
import type { ConstellationsArtifact } from '../@types/ConstellationsArtifact';
import type { ConstellationRenderer } from '../@types/ConstellationRenderer';
import { clearConstellations } from '../render/jobs/clearConstellations';
import { uploadConstellations } from '../render/jobs/uploadConstellations';

export function createConstellationsSlot(
  renderer: ConstellationRenderer,
): AssetSlot<ConstellationsArtifact, void> {
  const slot = createAssetSlot({
    name: 'constellations',
    fetch: constellationsFetcher,
    // The slot's committed value is what the pass reads to draw, and its arrival is the edge
    // core fades on.
    commit: (artifact) => uploadConstellations(renderer, artifact),
    onRelease: () => void clearConstellations(renderer),
  });
  slot.subscribe((s) => {
    if (s.kind === 'error') {
      console.warn('[engine] constellations failed to load:', s.error);
    }
  });
  return slot;
}
