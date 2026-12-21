import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { CloudShellDef } from '../../@types/CloudShellDef';
import type { CloudShellUniformValues } from '../../@types/CloudShellUniformValues';
import { bodyMapBindGroup } from '../../../../../services/gpu/resources/bodyMapBindGroup';
import { drawMesh } from '../../../../../services/gpu/resources/drawMesh';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import { CLOUD_SHELL_UNIFORMS } from '../../data/cloudShellUniforms';

/**
 * Draw the shell into the current pass, once per frame. `inside` (camera below the shell
 * radius) selects the front-cull variant: the outside one's back-cull discards every triangle
 * from in there. `mirrored` is `viewFlipsWinding`, which swaps the two.
 */
export const drawCloudShell: DrawFn<
  CloudShellDef,
  [uniforms: CloudShellUniformValues, inside: boolean, mirrored: boolean]
> = (pass, shell, uniforms, inside, mirrored) => {
  const { device, pipelines, resources } = shell;
  writeUniformBuffer(device, resources.uniforms, CLOUD_SHELL_UNIFORMS, uniforms);
  pass.setPipeline(inside !== mirrored ? pipelines.inside : pipelines.outside);
  pass.setBindGroup(0, bodyMapBindGroup(device, resources.maps, resources.uniforms));
  drawMesh(pass, resources.mesh);
};
