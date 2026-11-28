import type { EyeRenderer } from '../../../../src/layers/eye/globe/@types/EyeRenderer';
import type { AnatomyLabels } from '../anatomy/AnatomyLabels';
import type { BenchPresenter } from './BenchPresenter';
import type { GpuPassTimer } from './GpuPassTimer';

/** What the load saga builds once and the frame loop draws with. */
export type EyeBenchGpu = {
  readonly device: GPUDevice;
  readonly context: GPUCanvasContext;
  readonly renderer: EyeRenderer;
  readonly presenter: BenchPresenter;
  readonly labels: AnatomyLabels;
  /** Null when the device has no `timestamp-query`. */
  readonly timer: GpuPassTimer | null;
  /** Times the present pass (tone-map copy and labels) apart from the eye's own pass. */
  readonly presentTimer: GpuPassTimer | null;
};
