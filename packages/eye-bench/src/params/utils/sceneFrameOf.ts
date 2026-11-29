import type { ParamValues } from '../../../@types/params/ParamValues';
import type { BenchScene } from '../../../@types/scene/BenchScene';
import type { BenchSceneFrame } from '../../../@types/scene/BenchSceneFrame';
import { BENCH_SCENES } from '../../scene/data/benchScenes.constant';

/** The frame of the scene the Model choice shows. */
export function sceneFrameOf(values: ParamValues): BenchSceneFrame {
  return BENCH_SCENES[values.scene as BenchScene];
}
