import type { IsmMapFluidSetupInput } from './IsmMapFluidSetupInput';

/**
 * One fluid rebuild: the `ismMap` row key it answers (so the row can tell a landed map is its
 * own) and what to upload. A null setup is the no-generator case, which lands without dispatching.
 */
export type IsmMapFluidRequest = {
  readonly key: readonly unknown[];
  readonly setup: IsmMapFluidSetupInput | null;
};
