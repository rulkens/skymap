import type { FieldRig } from '../@types/FieldRig';
import { createFieldOverlayRenderer } from '../../overlay/render/fieldOverlayRenderer';
import { createIsmMapRenderer } from '../../ismMap/render/ismMapRenderer';
import { createPlacementRenderer } from '../../placement/render/placementRenderer';
import { createFieldVolumesRenderer } from '../../volumes/render/fieldVolumesRenderer';
import { createGalaxyFieldRenderer } from '../../render/galaxyFieldRenderer';

/** The field's renderers. Allocates only small buffers and compiles nothing; pipelines compile on the first `ready()` the planner asks. The overlay exists only when the tool asks. */
export function createFieldRig(
  device: GPUDevice,
  formats: {
    readonly hdrFormat: GPUTextureFormat;
    readonly dustMapFormat: GPUTextureFormat;
    readonly overlays?: boolean;
  },
): FieldRig {
  return {
    field: createGalaxyFieldRenderer(device, formats),
    volumes: createFieldVolumesRenderer(device),
    ism: createIsmMapRenderer(device),
    placement: createPlacementRenderer(device),
    ...(formats.overlays ? { overlay: createFieldOverlayRenderer(device, formats.hdrFormat) } : {}),
  };
}
