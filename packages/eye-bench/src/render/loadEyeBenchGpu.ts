import { initGpu } from '../../../shared/src/services/gpu/device';
import { createEyeSlot } from '../../../../src/layers/eye/globe/load/createEyeSlot';
import { loadFontAtlases } from '../../../../src/services/gpu/labelLayout/loadFontAtlases';
import type { EyeBenchGpu } from '../../@types/render/EyeBenchGpu';
import { createAnatomyLabels } from '../anatomy/render/createAnatomyLabels';
import { findVesselDirection } from '../anatomy/utils/findVesselDirection';
import {
  BENCH_DEPTH_FORMAT,
  BENCH_SAMPLE_COUNT,
  BENCH_SCENE_FORMAT,
} from '../data/eyeBench.constants';
import { createBenchPresenter } from './createBenchPresenter';
import { createGpuPassTimer } from './createGpuPassTimer';

/** The device, the eye renderer with its model and maps (the eye slot), the anatomy labels, and the bench's presenter and timers. */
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
  const [timer, presentTimer, bloomTimer] = await Promise.all([
    createGpuPassTimer(device),
    createGpuPassTimer(device),
    createGpuPassTimer(device),
  ]);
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
    timer,
    presentTimer,
    bloomTimer,
  };
}
