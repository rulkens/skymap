import { initGpu } from '../../../shared/src/services/gpu/device';
import { createEyeSlot } from '../../../../src/layers/eye/globe/load/createEyeSlot';
import { loadFontAtlases } from '../../../../src/services/gpu/labelLayout/loadFontAtlases';
import type { EyeBenchGpu } from '../../@types/render/EyeBenchGpu';
import { createAnatomyLabels } from '../anatomy/render/createAnatomyLabels';
import { findVesselDirection } from '../anatomy/utils/findVesselDirection';
import { createGpuTimingService } from '../../../../src/services/gpu/timing/gpuTimingService';
import { createPassTimingWindows } from '../../../../tools/utils/gpu/createPassTimingWindows';
import {
  BENCH_DEPTH_FORMAT,
  BENCH_SAMPLE_COUNT,
  BENCH_SCENE_FORMAT,
  BENCH_TIMED_SLOTS,
  PASS_STALE_FRAMES,
  PASS_WINDOW_FRAMES,
} from '../data/eyeBench.constants';
import { createBenchPresenter } from './createBenchPresenter';

/** The device, the eye renderer with its model and maps (the eye slot), the anatomy labels, and the bench's presenter and the app's timing service over its passes. */
export async function loadEyeBenchGpu(canvas: HTMLCanvasElement): Promise<EyeBenchGpu> {
  const gpu = await initGpu(canvas);
  const { device, context } = gpu;
  const eye = createEyeSlot(device, {
    colorFormat: BENCH_SCENE_FORMAT,
    depthFormat: BENCH_DEPTH_FORMAT,
    sampleCount: BENCH_SAMPLE_COUNT,
    reversedZ: false,
  });
  // The slot never throws: a failed fetch or commit is its error state.
  const [, atlases] = await Promise.all([eye.slot.load(), loadFontAtlases()]);
  const state = eye.slot.state();
  const renderer = eye.renderer();
  if (state.kind !== 'ready' || !renderer) {
    throw state.kind === 'error' ? state.error : new Error('eye bench: the eye did not load');
  }
  const { geometry, maps } = state.value;
  const presenter = createBenchPresenter(device, context);
  const timing = await createGpuTimingService(device, true, BENCH_TIMED_SLOTS);
  const windows = createPassTimingWindows(BENCH_TIMED_SLOTS, PASS_WINDOW_FRAMES, PASS_STALE_FRAMES);
  timing.subscribe((frame) => windows.record(frame));
  return {
    device,
    context,
    renderer,
    geometry,
    presenter,
    labels: createAnatomyLabels(
      gpu,
      atlases,
      { geometry, vesselDirection: findVesselDirection(maps.sclera) },
      presenter.overlayFormat,
    ),
    timing,
    passTimings: windows.timings,
  };
}
