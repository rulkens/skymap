import { fake } from './fake';
import type { BodyRuntime } from '../../src/layers/body/@types/BodyRuntime';

/**
 * The slice of `BodyRuntime` that map residency reads, resident for exactly the given
 * `${bodyId}:${kind}` slot keys; `atlasReady` makes the placeholder atlas resident.
 */
export function residentMapsRuntime(
  residentKeys: readonly string[] = [],
  atlasReady = false,
): Pick<BodyRuntime, 'textureSlots' | 'atlasSlot'> {
  const slots = new Map(residentKeys.map((k) => [k, { committed: () => ({}) }]));
  return fake<Pick<BodyRuntime, 'textureSlots' | 'atlasSlot'>>({
    textureSlots: slots,
    atlasSlot: { committed: () => (atlasReady ? {} : null) },
  });
}
