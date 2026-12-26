import type { GpuHandleRow } from '../../../@types/engine/handles/GpuHandleRow';
import type { GpuHandleKey } from '../../../@types/engine/handles/GpuHandleKey';
import type { GpuHandleConstructDeps } from '../../../@types/engine/handles/GpuHandleConstructDeps';
import type { EngineState } from '../../../@types/engine/state/EngineState';

/**
 * Constructs every row concurrently, then writes the results onto `state.gpu` in
 * row order. Rows never read each other's value from `state.gpu` (only `deps.*`
 * prerequisites built before the walk), so concurrency is safe.
 */
export async function constructGpuHandles(
  rows: readonly GpuHandleRow[],
  state: EngineState,
  deps: GpuHandleConstructDeps,
): Promise<void> {
  const built = await Promise.all(rows.map((row) => row.construct(state, deps)));
  rows.forEach((row, i) => {
    // Correlation lives at the row literal (GpuHandleRow distributes over
    // GpuHandleKey); tsc can't carry it through the loop var's union type.
    (state.gpu as Record<GpuHandleKey, unknown>)[row.key] = built[i];
  });
}
