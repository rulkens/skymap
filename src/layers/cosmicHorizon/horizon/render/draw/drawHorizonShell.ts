import type { OrbitCamera } from '../../../../../@types/camera/orbitCamera/OrbitCamera';
import type { ViewFrustum } from '../../../../../@types/camera/projection/ViewFrustum';
import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { HorizonShellDef } from '../../@types/HorizonShellDef';
import { cachedBindGroup } from '../../../../../services/gpu/resources/cachedBindGroup';
import { writeHorizonShellUniforms } from '../../utils/writeHorizonShellUniforms';
import { HORIZON_SHELL_LAYOUT } from '../layouts/horizonShellLayout';

/**
 * Draw the shell into the current pass: the view rays come from `cam`'s basis spanned by
 * `frustum` (the view's, so they match its `vp`). `fadeAlpha` in [0, 1] is the pass's handed fade;
 * the fragment multiplies it into the additive contribution.
 */
export const drawHorizonShell: DrawFn<
  HorizonShellDef,
  [cam: OrbitCamera, frustum: ViewFrustum, fadeAlpha: number]
> = (pass, shell, cam, frustum, fadeAlpha) => {
  const { device, pipelines, resources } = shell;
  writeHorizonShellUniforms(resources.scratch, cam, frustum, fadeAlpha);
  device.queue.writeBuffer(resources.uniforms, 0, resources.scratch.f32);
  pass.setPipeline(pipelines.shell);
  pass.setBindGroup(0, cachedBindGroup(device, HORIZON_SHELL_LAYOUT, resources.uniforms));
  pass.draw(6, 1);
};
