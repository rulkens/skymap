import type { Disposable } from '../../../@types/engine/handles/Disposable';
import { destroyRenderer } from '../../gpu/destroyRenderer';

/** Tears down one gpu handle: a data `Renderer` has no `destroy()`, so it goes through `destroyRenderer`. */
export function disposeHandle(handle: Disposable): void {
  if ('destroy' in handle) handle.destroy();
  else destroyRenderer(handle);
}
