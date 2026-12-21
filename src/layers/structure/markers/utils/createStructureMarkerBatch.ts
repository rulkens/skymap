import type { StructureId } from '../../../../@types/data/structure/StructureId';
import type { StructureMarkerBatch } from '../@types/StructureMarkerBatch';
import { STRUCTURE_IDS } from '../../../../data/structure/structureIds';
import { MARKER_CAMERA_UNIFORMS } from '../render/uniforms/structureMarkerCameraUniforms';
import {
  MARKER_INITIAL_CAPACITY,
  MARKER_INSTANCE_FLOATS,
} from '../data/structureMarkerInstance.constants';

/** A per-category bag seeded to 0 — a new structure source can't leave a bucket unset. */
function zeroed(): Record<StructureId, number> {
  return Object.fromEntries(STRUCTURE_IDS.map((c) => [c, 0])) as Record<StructureId, number>;
}

export function createStructureMarkerBatch(
  categories: readonly StructureId[],
): StructureMarkerBatch {
  return {
    categories,
    owned: new Set(categories),
    eye: [0, 0, 0],
    offsets: zeroed(),
    counts: zeroed(),
    total: 0,
    cpu: new Float32Array(MARKER_INITIAL_CAPACITY * MARKER_INSTANCE_FLOATS),
    camera: new Float32Array(MARKER_CAMERA_UNIFORMS.size / 4),
  };
}
