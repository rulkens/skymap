/**
 * lightTimeSpheresRenderer: one ray-sphere draw for every visible light-time sphere. Radii span
 * ~1e-14..3e2 Mpc, so the shader works in sphere-radius units: the CPU reduces each sphere to
 * `ro` and `c` in f64 and only the results round to f32. The quad covers just the largest visible
 * sphere's screen rect; the spheres are concentric, so that rect encloses the rest.
 */

import type { LightTimeSpheresRenderer } from '../@types/LightTimeSpheresRenderer';
import type { LightTimeSpheresRendererOptions } from '../@types/LightTimeSpheresRendererOptions';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { scratch } from '../../../../services/gpu/resources/scratch';
import { LIGHT_TIME_UNIFORMS } from '../data/lightTimeUniforms';
import { lightTimePipeline } from './pipelines/lightTimePipeline';

export function createLightTimeSpheresRenderer(
  device: GPUDevice,
  opts: LightTimeSpheresRendererOptions,
): LightTimeSpheresRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'lightTimeSpheres',
      specs: { spheres: lightTimePipeline(opts) },
      resources: {
        uniforms: uniformBuffer('lightTime-uniform-buffer', LIGHT_TIME_UNIFORMS.size),
        scratch: scratch('lightTime-scratch', { floats: LIGHT_TIME_UNIFORMS.size / 4 }),
      },
    }),
  );
}
