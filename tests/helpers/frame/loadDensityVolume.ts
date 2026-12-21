import type { CosmicWebDensityRuntime } from '../../../src/layers/cosmicWebDensity/@types/CosmicWebDensityRuntime';
import type { CosmicWebDensityFieldId } from '../../../src/layers/cosmicWebDensity/@types/CosmicWebDensityFieldId';

/** Makes field `id` of a fixture density runtime read as loaded, so the density passes turn on. */
export function loadDensityVolume(
  runtime: CosmicWebDensityRuntime,
  id: CosmicWebDensityFieldId,
): void {
  const slot = (
    runtime.slots as Record<string, { current: () => unknown; committed: () => unknown }>
  )[id]!;
  slot.committed = () => ({ loadedAtMs: 0 });
  slot.current = () => ({
    texture: {},
    gain: 1,
    nativeBox: { offset: [0, 0, 0], scale: [1, 1, 1] },
  });
}
