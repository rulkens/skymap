/**
 * drawOrbitConics — packs the trails that survive culling and issues the renderer's one draw.
 * The staging buffer is module-level and grown on demand: safe to share because `drawOrbitTrails`
 * copies it into the renderer's own buffer before returning.
 */

import type { OrbitTrail } from '../../../@types/rendering/orbitTrailRenderer/OrbitTrail';
import type { Ready } from '../../../@types/rendering/Ready';
import type { OrbitTrailDef } from '../../gpu/renderers/bodies/@types/OrbitTrailDef';
import type { OrbitTrailImpostorDef } from '../../gpu/renderers/bodies/@types/OrbitTrailImpostorDef';
import type { OrbitTrailView } from '../../../@types/rendering/orbitTrailRenderer/OrbitTrailView';
import { writeOrbitTrailRecord } from '../../../utils/orbit/writeOrbitTrailRecord';
import { ORBIT_TRAIL_INSTANCE_FLOATS as INSTANCE_FLOATS } from '../../gpu/renderers/bodies/data/orbitTrailInstanceFloats.constants';
import { drawOrbitTrails } from '../../gpu/renderers/bodies/render/draw/drawOrbitTrails';

let staging = new Float32Array(0);

export function drawOrbitConics(
  pass: GPURenderPassEncoder,
  renderer: Ready<OrbitTrailDef>,
  trails: readonly OrbitTrail[],
  at: OrbitTrailView,
  impostor?: Ready<OrbitTrailImpostorDef>,
): void {
  if (staging.length < trails.length * INSTANCE_FLOATS) {
    staging = new Float32Array(trails.length * INSTANCE_FLOATS);
  }
  let count = 0;
  for (const trail of trails) {
    const wrote = writeOrbitTrailRecord(
      {
        slabVp: at.slabVp,
        viewportPx: at.viewportPx,
        eyeMpc: at.eyeMpc,
        pxPerRad: at.pxPerRad,
        ...trail,
      },
      staging,
      count * INSTANCE_FLOATS,
    );
    if (wrote) count++;
  }
  if (count === 0) return;
  drawOrbitTrails(pass, renderer, {
    instances: staging,
    count,
    occluders: at.occluders,
    depth: at.depth,
    impostor,
  });
}
