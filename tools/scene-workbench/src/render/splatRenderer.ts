/**
 * createSplatRenderer — Gaussian splats as covariance-projected quads (shaders/splat/), one
 * instance per LIVE `order` entry (`drawCount`, which the depth sort shortens to the clip box's
 * survivors), blended back-to-front over the depth the lidar pass already wrote (depth-tested,
 * never depth-writing).
 */
import type { SceneTargetOptions } from '../../@types/SceneTargetOptions';
import type { SplatRenderer } from '../../@types/SplatRenderer';
import { createRenderer } from '../../../../src/services/gpu/createRenderer';
import { rendererDef } from '../../../../src/services/gpu/rendererDef';
import { splatPipeline } from './pipelines/splatPipeline';

export function createSplatRenderer(device: GPUDevice, opts: SceneTargetOptions): SplatRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'scene-splat',
      pipelines: { deg0: splatPipeline(0, opts), deg1: splatPipeline(1, opts) },
      resources: {},
    }),
  );
}
