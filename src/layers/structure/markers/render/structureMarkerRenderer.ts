/**
 * structureMarkerRenderer: one slab's halo + ring overlay for its structure categories. Halo,
 * ring and ring-pick share one instance buffer and one explicit pipeline layout, so a single
 * bind group is valid against each (`layout: 'auto'` does not guarantee that). Per-category
 * draws bind that category's SourceUniforms at group 2, whose pick code the ring-pick fragment
 * composes into the packed identity.
 */

import type { StructureMarkerRenderer } from '../@types/StructureMarkerRenderer';
import type { StructureMarkerRendererOptions } from '../@types/StructureMarkerRendererOptions';
import type { StructureMarkerSourceSpecs } from '../@types/StructureMarkerSourceSpecs';
import { STRUCTURE_IDS } from '../../../../data/structure/structureIds';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { dynamicBuffer } from '../../../../services/gpu/resources/dynamicBuffer';
import { scratch } from '../../../../services/gpu/resources/scratch';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { CAMERA_UNIFORM_BYTES } from '../../../../services/gpu/lib/cameraUniforms';
import {
  MARKER_FADE_DUMMY_BYTES,
  MARKER_SOURCE_UNIFORM_BYTES,
} from '../data/structureMarkerInstance';
import { createStructureMarkerBatch } from '../utils/createStructureMarkerBatch';
import { structureMarkerHaloPipeline } from './pipelines/structureMarkerHaloPipeline';
import { structureMarkerRingPickPipeline } from './pipelines/structureMarkerRingPickPipeline';
import { structureMarkerRingPipeline } from './pipelines/structureMarkerRingPipeline';

const sourceSpecs = Object.fromEntries(
  STRUCTURE_IDS.map((id) => [
    `source-${id}`,
    uniformBuffer(`structure-marker-source-${id}`, MARKER_SOURCE_UNIFORM_BYTES),
  ]),
) as StructureMarkerSourceSpecs;

export function createStructureMarkerRenderer(
  device: GPUDevice,
  opts: StructureMarkerRendererOptions,
): StructureMarkerRenderer {
  const renderer = createRenderer(
    device,
    rendererDef({
      label: 'structureMarkers',
      specs: {
        halo: structureMarkerHaloPipeline(opts),
        ring: structureMarkerRingPipeline(opts),
        ringPick: structureMarkerRingPickPipeline(opts),
      },
      resources: {
        camera: uniformBuffer('structure-marker-uniforms', CAMERA_UNIFORM_BYTES),
        pickCamera: uniformBuffer('structure-marker-pick-camera', CAMERA_UNIFORM_BYTES),
        fade: uniformBuffer('structure-marker-fade-dummy', MARKER_FADE_DUMMY_BYTES),
        instances: dynamicBuffer('structure-marker-instances', GPUBufferUsage.VERTEX),
        batch: scratch('structure-marker-batch', () => createStructureMarkerBatch(opts.categories)),
        ...sourceSpecs,
      },
    }),
  );
  // A pick code is fixed for the renderer's life, so it is written once.
  for (const id of STRUCTURE_IDS) {
    const code = new Uint32Array(MARKER_SOURCE_UNIFORM_BYTES / 4);
    code[0] = opts.codeOf(id);
    device.queue.writeBuffer(renderer.resources[`source-${id}`], 0, code);
  }
  return renderer;
}
