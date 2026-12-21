import type { GalaxyIsmMapGridRadius } from '../../ismMap/@types/GalaxyIsmMapGridRadius';

/** What a stage run changed that the app reads back: the map and orientation grids a rebuild settled on. */
export type FieldRebuilt = {
  readonly ismMapGrid?: GalaxyIsmMapGridRadius;
  readonly orientationGrid?: GalaxyIsmMapGridRadius;
};
