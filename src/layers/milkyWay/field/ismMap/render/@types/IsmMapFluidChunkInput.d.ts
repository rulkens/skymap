import type { IsmMapFluidEvents } from '../../@types/IsmMapFluidEvents';

/** The steps `from` to `to` (exclusive) of a run whose setup is uploaded; `events` only sizes the bound range. */
export type IsmMapFluidChunkInput = {
  readonly from: number;
  readonly to: number;
  readonly events: IsmMapFluidEvents;
};
