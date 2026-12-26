import type { Keyed } from '../../../@types/rendering/resources/Keyed';
import type { Materialized } from '../../../@types/rendering/resources/Materialized';
import type { LeafResourceSpecRecord } from '../../../@types/rendering/resources/LeafResourceSpecRecord';
import { createResource } from './createResource';

/**
 * The key's resources: materialised on the first call (from `args`, when the spec takes any), the
 * same object after. `destroyRenderer` frees every key; `releaseResources` frees one.
 */
export function resourcesFor<R extends LeafResourceSpecRecord, A>(
  device: GPUDevice,
  keyedResources: Keyed<R, A>,
  key: string,
  ...args: [A] extends [void] ? [] : [args: A]
): Materialized<R> {
  const cached = keyedResources.cache.get(key);
  if (cached !== undefined) return cached;
  const made: Record<string, unknown> = {};
  for (const [name, spec] of Object.entries(keyedResources.spec.make(key, args[0] as A))) {
    made[name] = createResource(device, spec, `${keyedResources.label}[${key}].${name}`);
  }
  keyedResources.cache.set(key, made as Materialized<R>);
  return made as Materialized<R>;
}
