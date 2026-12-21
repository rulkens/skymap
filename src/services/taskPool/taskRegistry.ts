import type { TaskRow } from './@types/TaskRow';

/**
 * TASKS: every function that runs off the main thread. Row key = the task module's single
 * export. Rows import lazily so a task's code is fetched by a worker, never the main bundle.
 * `ping` is the pool's smoke row: the tests run the real pool through it.
 */
export const TASKS = {
  ping: { load: () => import('./pingTask.task') },
  pointBuffer: {
    load: () =>
      import('../../layers/galaxyCatalog/pointSprites/utils/buildPointInterleavedBuffer.task'),
  },
  asteroidCatalog: {
    load: () => import('../../layers/asteroids/catalog/load/parseAsteroidCatalog.task'),
  },
  // Pinned: the field model's node graph lives in the worker's module scope, so every call must land on worker 0.
  fieldModel: {
    load: () => import('../../layers/milkyWay/field/tasks/fieldModel.task'),
    pin: true,
  },
} as const satisfies Record<string, TaskRow>;
