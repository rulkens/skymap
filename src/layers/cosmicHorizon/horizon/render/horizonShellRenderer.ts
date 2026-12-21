/**
 * horizonShellRenderer: the translucent observable-universe horizon shell, an analytic
 * ray-marched sphere drawn as one fullscreen quad (`drawHorizonShell`). The ray-sphere quadratic
 * runs in gigaparsecs: in Mpc its `dot(center, center)` term reaches ~9e8, past fp32's exact
 * integers (~1.7e7), and the intersection loses precision.
 */

import type { HorizonShellRenderer } from '../@types/HorizonShellRenderer';
import type { HorizonShellRendererOptions } from '../@types/HorizonShellRendererOptions';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { scratch } from '../../../../services/gpu/resources/scratch';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { HORIZON_SHELL_UNIFORM_BYTES } from '../data/horizonShellUniformBytes';
import { createHorizonShellScratch } from '../utils/createHorizonShellScratch';
import { horizonShellPipeline } from './pipelines/horizonShellPipeline';

export function createHorizonShellRenderer(
  device: GPUDevice,
  opts: HorizonShellRendererOptions,
): HorizonShellRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'horizonShell',
      specs: { shell: horizonShellPipeline(opts) },
      resources: {
        uniforms: uniformBuffer('horizonShell-uniform-buffer', HORIZON_SHELL_UNIFORM_BYTES),
        scratch: scratch('horizonShell-scratch', createHorizonShellScratch),
      },
    }),
  );
}
