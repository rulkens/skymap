import type { ReadyRecord } from '../../@types/rendering/ReadyRecord';
import type { RendererRecord } from '../../@types/rendering/RendererRecord';
import type { ReadyRecordEntry } from '../../@types/rendering/ReadyRecordEntry';
import { ready } from './ready';
import { rendererFailed } from './rendererFailed';

/** A declared renderer is not built yet: the row is skipped, silently. */
export const NOT_BUILT = Symbol('notBuilt');
/** A declared renderer is still compiling: the row is skipped and the frame votes `loading`. */
export const LOADING = Symbol('loading');

// One entry per row and channel, so a record the declaration rebuilds each frame maps to the
// same ready record while its renderers are the same ones.
const entries = {
  draw: new WeakMap<object, ReadyRecordEntry>(),
  pick: new WeakMap<object, ReadyRecordEntry>(),
};

/**
 * The declared record as ready views, `NOT_BUILT` if any value is null or failed to compile, `LOADING` if any is
 * still compiling. Asks every renderer, so each starts compiling at once. Allocates only
 * when the declared renderers change.
 */
export function readyRecord(
  device: GPUDevice,
  declared: RendererRecord,
  owner: object,
  channel: 'draw' | 'pick',
): ReadyRecord<RendererRecord> | typeof NOT_BUILT | typeof LOADING {
  const cache = entries[channel];
  const entry = cache.get(owner);
  let count = 0;
  let loading = false;
  let same = entry !== undefined;
  for (const key in declared) {
    const renderer = declared[key];
    if (renderer === null || renderer === undefined) return NOT_BUILT;
    const view = ready(device, renderer);
    if (view === null) {
      if (rendererFailed(device, renderer)) return NOT_BUILT;
      loading = true;
    } else if (same && (entry!.keys[count] !== key || entry!.views[count] !== view)) same = false;
    count++;
  }
  if (loading) return LOADING;
  if (same && entry!.keys.length === count) return entry!.record as ReadyRecord<RendererRecord>;
  const keys: string[] = [];
  const views: object[] = [];
  const record: Record<string, object> = {};
  for (const key in declared) {
    const view = ready(device, declared[key]!)!;
    keys.push(key);
    views.push(view);
    record[key] = view;
  }
  cache.set(owner, { keys, views, record });
  return record as ReadyRecord<RendererRecord>;
}
