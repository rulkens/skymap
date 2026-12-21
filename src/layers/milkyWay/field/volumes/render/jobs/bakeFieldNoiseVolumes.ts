import type { JobFn } from '../../../../../../@types/rendering/JobFn';
import type { FieldVolumesDef } from '../../@types/FieldVolumesDef';
import { compilePipeline } from '../../../../../../../packages/shared/src/services/gpu/pipelines/compilePipeline';
import { bindGroupLayout } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { resourcesFor } from '../../../../../../services/gpu/resources/resourcesFor';
import { FIELD_VOLUME_BAKES } from '../../data/fieldVolumeBakes';
import { FIELD_VOLUME_NAMES } from '../../data/fieldVolumeNames';
import { fieldVolumeTexture } from '../../utils/fieldVolumeTexture';
import { BAKE_VOLUME_LAYOUT } from '../layouts/bakeVolumeLayout';

/**
 * Fills the three noise volumes once, in an encoder of their own and never the frame's. Awaits
 * only the bake pipelines, skips a volume already resident, and drops out without allocating
 * when `signal` aborted while it waited (the field went off), so a late bake cannot resurrect
 * what `releaseFieldVolumes` freed.
 */
export const bakeFieldNoiseVolumes: JobFn<FieldVolumesDef, [signal?: AbortSignal], void> = async (
  volumes,
  signal,
) => {
  const { device, specs, resources } = volumes;
  const pipelines = await Promise.all(
    FIELD_VOLUME_NAMES.map((name) => compilePipeline(device, specs[`${name}Bake`]).promise),
  );
  if (signal?.aborted) return;
  const encoder = device.createCommandEncoder({ label: 'galaxy:fieldVolumeBake' });
  FIELD_VOLUME_NAMES.forEach((name, i) => {
    if (fieldVolumeTexture(volumes, name) !== undefined) return;
    const { texture } = resourcesFor(device, resources.volumes, name);
    const { size, workgroupSize } = FIELD_VOLUME_BAKES[name];
    const pass = encoder.beginComputePass({ label: `galaxy:${name}BakePass` });
    pass.setPipeline(pipelines[i] as GPUComputePipeline);
    pass.setBindGroup(
      0,
      device.createBindGroup({
        label: `galaxy:${name}BakeBG`,
        layout: bindGroupLayout(device, BAKE_VOLUME_LAYOUT),
        entries: [{ binding: 0, resource: texture.createView() }],
      }),
    );
    const groups = size / workgroupSize;
    pass.dispatchWorkgroups(groups, groups, groups);
    pass.end();
  });
  device.queue.submit([encoder.finish()]);
};
