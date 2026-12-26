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
  earthMesh: { load: () => import('../../layers/body/earth/tasks/earthMesh.task') },
  deflectionLut: { load: () => import('../../layers/blackHoles/lensing/tasks/deflectionLut.task') },
  sampledTrails: { load: () => import('../../utils/trails/sampledTrails.task') },
  fieldModel: { load: () => import('../../layers/milkyWay/field/tasks/fieldModel.task') },
} as const satisfies Record<string, TaskRow>;
