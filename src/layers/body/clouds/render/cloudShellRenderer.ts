/**
 * cloudShellRenderer: the body-agnostic translucent cloud shell above a planet's opaque surface.
 * One closed `uvSphereMesh`, an equirectangular grey coverage map (`r8unorm`, sampled raw), the
 * shared sun-relative Lambert term, straight-alpha OVER. It holds no body facts: the caller scales
 * the unit sphere via `composeBodyMvp`. One non-dynamic uniform buffer, so at most one draw per
 * frame (else `queue.writeBuffer` races the pending `queue.submit`). Depth-TESTED against the
 * opaque planet, never written; `drawCloudShell`'s `inside` picks the front-cull variant.
 */

import type { CloudShellRenderer } from '../@types/CloudShellRenderer';
import type { CloudShellRendererOptions } from '../@types/CloudShellRendererOptions';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { mapLayers } from '../../../../services/gpu/resources/mapLayers';
import { meshBuffers } from '../../../../services/gpu/resources/meshBuffers';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { scratch } from '../../../../services/gpu/resources/scratch';
import { uvSphereMesh } from '../../../../utils/math/uvSphereMesh';
import { CLOUD_SHELL_MAP_KINDS } from '../data/cloudShellMapKinds';
import { CLOUD_SHELL_MAP_SAMPLER } from '../data/cloudShellMapSampler';
import { CLOUD_SHELL_TESSELLATION } from '../data/cloudShellTessellation';
import { CLOUD_SHELL_UNIFORMS } from '../data/cloudShellUniforms';
import { CLOUD_SHELL_LAYOUT } from './layouts/cloudShellLayout';
import { cloudShellPipeline } from './pipelines/cloudShellPipeline';

export function createCloudShellRenderer(
  device: GPUDevice,
  opts: CloudShellRendererOptions,
): CloudShellRenderer {
  const mesh = uvSphereMesh(CLOUD_SHELL_TESSELLATION.segments, CLOUD_SHELL_TESSELLATION.rings);
  return createRenderer(
    device,
    rendererDef({
      label: 'cloudShell',
      specs: {
        outside: cloudShellPipeline({ ...opts, cullMode: 'back' }),
        inside: cloudShellPipeline({ ...opts, cullMode: 'front' }),
      },
      resources: {
        uniforms: uniformBuffer('cloudShell-uniform-buffer', CLOUD_SHELL_UNIFORMS.size),
        scratch: scratch('cloudShell-scratch', { floats: CLOUD_SHELL_UNIFORMS.size / 4 }),
        mesh: meshBuffers('cloudShell', [mesh.positions, mesh.uvs], mesh.indices),
        maps: mapLayers('cloudShell', {
          maps: CLOUD_SHELL_MAP_KINDS,
          layout: CLOUD_SHELL_LAYOUT,
          sampler: CLOUD_SHELL_MAP_SAMPLER,
        }),
      },
    }),
  );
}
