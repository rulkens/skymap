import type { EyeRenderer } from '../../../../src/layers/eye/globe/@types/EyeRenderer';
import type { EyeGeometry } from '../../../../src/layers/eye/globe/@types/geometry/EyeGeometry';
import type { AnatomyLabels } from '../anatomy/AnatomyLabels';
import type { BenchPresenter } from './BenchPresenter';
import type { GpuPassTimer } from './GpuPassTimer';

/** What the load saga builds once and the frame loop draws with. */
export type EyeBenchGpu = {
  readonly device: GPUDevice;
  readonly context: GPUCanvasContext;
  readonly renderer: EyeRenderer;
  /** The loaded model's surfaces and fits: the double-click reads the pupil's plane off it. */
  readonly geometry: EyeGeometry;
  readonly presenter: BenchPresenter;
  readonly labels: AnatomyLabels;
  /** Null when the device has no `timestamp-query`. */
  readonly timer: GpuPassTimer | null;
  /** Times the present pass (tone-map copy and labels) apart from the eye's own pass. */
  readonly presentTimer: GpuPassTimer | null;
  /** Times the bloom, its bright pass to its fold, as the app's `'bloom'` slot does. */
  readonly bloomTimer: GpuPassTimer | null;
};
