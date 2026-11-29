import type { EyeEnvironment } from '../../../../src/@types/eye/EyeEnvironment';
import type { CellAssetId } from '../../../../src/layers/retinalCells/chain/@types/CellAssetId';
import type { CellRenderer } from '../../../../src/layers/retinalCells/chain/@types/CellRenderer';
import type { EyeBenchGpu } from './EyeBenchGpu';

/** The mutable, non-serialisable side of the bench: what the store cannot hold. */
export type EyeBenchResources = {
  /** Set by Viewport before it announces itself; the load saga reads it. */
  canvas: HTMLCanvasElement | null;
  /** Set by the load saga; the frame loop draws once it is non-null. */
  gpu: EyeBenchGpu | null;
  /** Set by the cell saga once a view first shows that file and its data is there. */
  readonly cells: Record<CellAssetId, CellRenderer | null>;
  /** The chosen environment once loaded; null for the analytic windows. The frame loop hands it on. */
  environment: EyeEnvironment | null;
  /** Resolved by the frame loop after each drawn frame (`window.__skymap.nextFrame`). */
  readonly frameWaiters: (() => void)[];
};
