import type { EyeBenchWindow } from '../../@types/automation/EyeBenchWindow';
import type { EyeBenchResources } from '../../@types/render/EyeBenchResources';
import type { EyeBenchStore } from '../../@types/store/EyeBenchStore';
import { shownCellAsset } from '../params/utils/shownCellAsset';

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
  // A sub-layer switched on by the link fetches its files on its first draw (the retina OCT); a
  // cell file fetches its own once shown, and a missing one is a state to shoot, not to wait on.
  const cellPending = (): boolean => {
    const { params, cell } = store.getState();
    const id = shownCellAsset(params.values);
    return id !== null && (cell[id].status === 'idle' || cell[id].status === 'loading');
  };
  const untilLoaded = async (): Promise<void> => {
    while (resources.gpu?.renderer.loading() || cellPending()) await nextFrame();
    await nextFrame();
  };
  (window as EyeBenchWindow).__skymap = {
    ready,
    nextFrame,
    settled: () => ready.then(nextFrame).then(nextFrame).then(untilLoaded),
    unsettled: () => {
      const { status, error } = store.getState().load;
      if (status === 'ready') return [];
      return [error ?? 'loading the eye model and its maps'];
    },
    projectRoot: __SKYMAP_PROJECT_ROOT__,
  };
}
