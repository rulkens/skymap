/**
 * Non-null throughout — `create` builds both before returning, so the pass,
 * compute row, and fade guard read `renderer` with no null check.
 */

import type { AssetSlot } from '../../../../packages/shared/src/@types/loading/AssetSlot';
import type { ScalarCube } from '../../../../packages/shared/src/@types/data/volume/ScalarCube';
import type { FlowSim } from '../streamlines/@types/FlowSim';
import type { FlowFieldRenderer } from '../streamlines/@types/FlowFieldRenderer';

export type FlowRuntime = {
  readonly renderer: FlowFieldRenderer;
  /** Between-frame state (seed latch, pulse phase, frame counter), kept off the renderer. */
  readonly sim: FlowSim;
  readonly slot: AssetSlot<ScalarCube, void>;
};
