import type { GpuHandleKey } from './GpuHandleKey';
import type { Disposable } from './Disposable';

// One freshly built handle per `rebuildOnSwapFormat` row of `GPU_HANDLE_ROWS`,
// keyed by the `state.gpu` field it replaces when `applySwapFormat` swaps it in.
export type SwapRendererSet = ReadonlyMap<GpuHandleKey, Disposable>;
