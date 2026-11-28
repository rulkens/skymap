import { initGpu } from '../../../shared/src/services/gpu/device';
import { createEyeRenderer } from '../../../../src/layers/eye/globe/render/createEyeRenderer';
import { parseEyeGlb } from '../../../../src/layers/eye/globe/load/parseEyeGlb';
import { loadFontAtlases } from '../../../../src/services/gpu/labelLayout/loadFontAtlases';
import type { EyeBenchGpu } from '../../@types/render/EyeBenchGpu';
import { createAnatomyLabels } from '../anatomy/render/createAnatomyLabels';
import { findVesselDirection } from '../anatomy/utils/findVesselDirection';
import {
  BENCH_DEPTH_FORMAT,
  BENCH_SAMPLE_COUNT,
  BENCH_SCENE_FORMAT,
  EYE_BENCH_ASSETS,
} from '../data/eyeBench.constants';
import { fetchBenchAsset } from '../utils/net/fetchBenchAsset';
import { createBenchPresenter } from './createBenchPresenter';
import { createGpuPassTimer } from './createGpuPassTimer';

/** The device, the eye renderer with its model and maps, the anatomy labels, and the bench's presenter and timers. */
export async function loadEyeBenchGpu(canvas: HTMLCanvasElement): Promise<EyeBenchGpu> {
  const gpu = await initGpu(canvas);
  const { device, context } = gpu;
  // Both maps' alpha is data (blur, relief), not coverage: premultiplying would darken their colour.
  const bitmapOf = (url: string): Promise<ImageBitmap> =>
    fetchBenchAsset(url)
      .then((r) => r.blob())
      .then((blob) =>
        createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }),
      );
  const [glb, iris, sclera, atlases] = await Promise.all([
    fetchBenchAsset(EYE_BENCH_ASSETS.glb).then((r) => r.arrayBuffer()),
    bitmapOf(EYE_BENCH_ASSETS.irisMap),
    bitmapOf(EYE_BENCH_ASSETS.scleraMap),
    loadFontAtlases(),
  ]);
  const geometry = parseEyeGlb(glb);
  const renderer = createEyeRenderer(
    device,
    {
      colorFormat: BENCH_SCENE_FORMAT,
      depthFormat: BENCH_DEPTH_FORMAT,
      sampleCount: BENCH_SAMPLE_COUNT,
    },
    geometry,
    { iris, sclera },
  );
  const presenter = createBenchPresenter(device, context);
  return {
    device,
    context,
    renderer,
    presenter,
    labels: createAnatomyLabels(
      gpu,
      atlases,
      { geometry, vesselDirection: findVesselDirection(sclera) },
      presenter.overlayFormat,
    ),
    timer: createGpuPassTimer(device),
    presentTimer: createGpuPassTimer(device),
  };
}
