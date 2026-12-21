/**
 * Page script that settles once the first scene has settled. window.__cosmomap is the app's automation
 * hook (src/state/automation/installCosmoMapHook.ts), installed on every load.
 */
export const WHEN_READY = `new Promise((done) => {
  const poll = () => (window.__cosmomap ? window.__cosmomap.ready.then(done, done) : setTimeout(poll, 100));
  poll();
})`;
