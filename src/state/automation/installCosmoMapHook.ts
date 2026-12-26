/**
 * installCosmoMapHook — publishes `window.__cosmomap`, the hook every Playwright
 * tool waits on. Always installed (no URL gate); `ready` is lazy so a normal
 * visit never subscribes to the store for it.
 */
import { whenStablyReady } from '../lifecycle/whenStablyReady';
import type { CosmoMapHook } from '../../@types/automation/CosmoMapHook';
import type { CosmoMapWindow } from '../../@types/automation/CosmoMapWindow';
import type { EngineHandle } from '../../@types/engine/EngineHandle';
import type { AppStore } from '../../store/types';

export function installCosmoMapHook(store: AppStore, engine: EngineHandle): void {
  let ready: Promise<void> | undefined;
  const hook: CosmoMapHook = {
    get ready() {
      return (ready ??= whenStablyReady(store));
    },
    dispatch: store.dispatch,
    getState: () => store.getState(),
    nextFrame: () => engine.nextFrame(),
    settled: () => engine.settled(),
    unsettled: () => engine.debug.unsettled(),
    projectRoot: __COSMOMAP_PROJECT_ROOT__,
  };
  (window as CosmoMapWindow).__cosmomap = hook;
}
