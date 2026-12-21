import type { Disposable } from '../../../@types/engine/handles/Disposable';
import { destroyRenderer } from '../../gpu/destroyRenderer';

/** Release one `state.gpu` handle, whichever shape it has (the `destroy()` branch goes with the LegacyRenderer adapter). */
export function disposeGpuHandle(handle: Disposable): void {
  if ('destroy' in handle) handle.destroy();
  else destroyRenderer(handle);
}
