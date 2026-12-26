import type { DigVeilBudget } from './DigVeilBudget';
import type { PlaceDigVeilWarp } from './PlaceDigVeilWarp';

export type PlaceDigVeilDispatchInput = {
  readonly seed: number;
  readonly budget: DigVeilBudget;
  readonly reservationOffset: number;
  readonly generatorIsFluid: boolean;
  readonly cdfRings: number;
  readonly cdfAz: number;
  readonly cdfRMin: number;
  readonly cdfRMax: number;
  readonly warp: PlaceDigVeilWarp;
  readonly hiiCompsBuffer: GPUBuffer;
};
