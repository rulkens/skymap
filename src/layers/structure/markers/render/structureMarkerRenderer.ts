import type { StructureMarkerRenderer } from '../@types/StructureMarkerRenderer';
import type { StructureMarkerRendererOptions } from '../@types/StructureMarkerRendererOptions';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { bufferSlot } from '../../../../services/gpu/resources/bufferSlot';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { MARKER_FADE_DUMMY_BYTES } from '../data/structureMarkerInstance.constants';
import { MARKER_CAMERA_UNIFORMS } from './uniforms/structureMarkerCameraUniforms';
import { structureMarkerHaloPipeline } from './pipelines/structureMarkerHaloPipeline';
import { structureMarkerRingPickPipeline } from './pipelines/structureMarkerRingPickPipeline';
import { structureMarkerRingPipeline } from './pipelines/structureMarkerRingPipeline';
import { structureMarkerSourceSpecs } from './pipelines/structureMarkerSourceSpecs';

/**
 * structureMarkerRenderer: one slab's halo + ring overlay for its structure categories. Halo,
 * ring and ring-pick share one instance buffer and one explicit pipeline layout, so a single
 * bind group is valid against each (`layout: 'auto'` does not guarantee that). Per-category
 * draws bind that category's SourceUniforms at group 2, whose pick code the ring-pick fragment
 * composes into the packed identity.
 */
export function createStructureMarkerRenderer(
  device: GPUDevice,
  opts: StructureMarkerRendererOptions,
): StructureMarkerRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'structureMarkers',
      pipelines: {
        halo: structureMarkerHaloPipeline(opts),
        ring: structureMarkerRingPipeline(opts),
        ringPick: structureMarkerRingPickPipeline(opts),
      },
      resources: {
        camera: uniformBuffer('structure-marker-uniforms', MARKER_CAMERA_UNIFORMS.size),
        pickCamera: uniformBuffer('structure-marker-pick-camera', MARKER_CAMERA_UNIFORMS.size),
        fade: uniformBuffer('structure-marker-fade-dummy', MARKER_FADE_DUMMY_BYTES),
        instances: bufferSlot('structure-marker-instances', GPUBufferUsage.VERTEX),
        ...structureMarkerSourceSpecs(opts.codeOf),
      },
    }),
  );
}
