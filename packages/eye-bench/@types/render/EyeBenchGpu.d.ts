import type { EyeRenderer } from '../../../../src/layers/eye/globe/@types/EyeRenderer';
import type { EyeGeometry } from '../../../../src/layers/eye/globe/@types/geometry/EyeGeometry';
import type { GpuTimingService } from '../../../../src/@types/gpu/timing/GpuTimingService';
import type { PassTiming } from '../../../../tools/@types/gpu/PassTiming';
import type { AnatomyLabels } from '../anatomy/AnatomyLabels';
import type { BenchPresenter } from './BenchPresenter';

/** What the load saga builds once and the frame loop draws with. */
export type EyeBenchGpu = {
  readonly device: GPUDevice;
  readonly context: GPUCanvasContext;
  readonly renderer: EyeRenderer;
  /** The loaded model's surfaces and fits: the double-click reads the pupil's plane off it. */
  readonly geometry: EyeGeometry;
  readonly presenter: BenchPresenter;
  readonly labels: AnatomyLabels;
  /** The app's GPU timing service over `BENCH_TIMED_SLOTS`; disabled when the device cannot time. */
  readonly timing: GpuTimingService;
  /** Its rows so far, one per pass that reported recently, in `BENCH_TIMED_SLOTS` order. */
  readonly passTimings: () => readonly PassTiming[];
};
