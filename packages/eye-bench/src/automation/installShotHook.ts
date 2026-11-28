import type { EyeBenchWindow } from '../../@types/automation/EyeBenchWindow';
import type { EyeBenchResources } from '../../@types/render/EyeBenchResources';
import type { EyeBenchStore } from '../../@types/store/EyeBenchStore';

/** Installs the slice of `window.__skymap` that `npm run shot` waits on; ready is the first
 * frame drawn after the load succeeds, and a load error stays visible in `unsettled`. */
export function installShotHook(resources: EyeBenchResources, store: EyeBenchStore): void {
  const nextFrame = (): Promise<void> =>
    new Promise((resolve) => resources.frameWaiters.push(resolve));
  const ready = new Promise<void>((resolve) => {
    const unsubscribe = store.subscribe(() => {
      if (store.getState().load.status !== 'ready') return;
      unsubscribe();
      void nextFrame().then(resolve);
    });
  });
  (window as EyeBenchWindow).__skymap = {
    ready,
    nextFrame,
    settled: () => ready.then(nextFrame).then(nextFrame),
    unsettled: () => {
      const { status, error } = store.getState().load;
      if (status === 'ready') return [];
      return [error ?? 'loading the eye model and its maps'];
    },
    projectRoot: __SKYMAP_PROJECT_ROOT__,
  };
}
