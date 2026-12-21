import type { GalaxyIsmMapGridRadius } from '../../@types/GalaxyIsmMapGridRadius';

/** The orientation chain's scale and pedestal lanes; the tensor reads the grid from `mapGrid`, the pedestal needs it here. */
export type IsmMapOrientationDispatchInput = {
  readonly grid: GalaxyIsmMapGridRadius;
  readonly sigmaDerivTexels: number;
  readonly sigmaIntegTexels: number;
  /** `gasFloor: 1` flattens the pedestal for a blank map (generator off); `gasScaleLength` must stay finite even then. */
  readonly gasFloor: number;
  readonly gasScaleLength: number;
  /** `ISM_MAP_AMBIENT_DUST`, passed live so the shader restates no constant. */
  readonly ambient: number;
};
