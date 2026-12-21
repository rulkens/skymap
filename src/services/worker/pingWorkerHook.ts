import { TASKS } from './taskRegistry';

/** TEMPORARY (Task 1 proof, deleted in Task 2): `?pingworker` round-trips `ping` through a module worker. */
export function pingWorkerHook(): void {
  const worker = new Worker(new URL('./taskWorker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (e) => {
    const out = `pingworker ${JSON.stringify(e.data)} rows=${Object.keys(TASKS)}`;
    console.log(out);
    document.title = out;
  };
  worker.onerror = (e) => console.log(`pingworker ERROR ${e.message}`);
  worker.postMessage({ id: 1, name: 'ping', args: [41] });
}
