import type { Plain } from './Plain';

/** TaskFn: a pure function a `*.task.ts` exports; args and result are `Plain`. */
export type TaskFn = (...args: never[]) => Plain | Promise<Plain>;
