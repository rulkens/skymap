/**
 * drawOrbitConics — writes the trails that survive culling into the renderer's columns and issues
 * its one draw. Trails past `MAX_ORBIT_TRAILS` are dropped.
 */

import type { OrbitTrail } from '../../../@types/rendering/orbitTrailRenderer/OrbitTrail';
import type { Ready } from '../../../@types/rendering/Ready';
import type { OrbitTrailDef } from '../../gpu/renderers/bodies/@types/OrbitTrailDef';
import type { OrbitTrailImpostorDef } from '../../gpu/renderers/bodies/@types/OrbitTrailImpostorDef';
import type { OrbitTrailView } from '../../../@types/rendering/orbitTrailRenderer/OrbitTrailView';
import { writeOrbitTrailRecord } from '../../../utils/orbit/writeOrbitTrailRecord';
import { MAX_ORBIT_TRAILS } from '../../gpu/renderers/bodies/data/maxOrbitTrails.constants';
import { drawOrbitTrails } from '../../gpu/renderers/bodies/render/draw/drawOrbitTrails';

export function drawOrbitConics(
  pass: GPURenderPassEncoder,
  renderer: Ready<OrbitTrailDef>,
  trails: readonly OrbitTrail[],
  at: OrbitTrailView,
  impostor?: Ready<OrbitTrailImpostorDef>,
): void {
  const { resources } = renderer;
  let count = 0;
  for (const trail of trails) {
    if (count === MAX_ORBIT_TRAILS) break;
    const wrote = writeOrbitTrailRecord(
      {
        slabVp: at.slabVp,
        viewportPx: at.viewportPx,
        eyeMpc: at.eyeMpc,
        pxPerRad: at.pxPerRad,
        ...trail,
      },
      resources,
      count,
    );
    if (wrote) count++;
  }
  if (count === 0) return;
  drawOrbitTrails(pass, renderer, {
    columns: resources,
    count,
    viewportPx: at.viewportPx,
    occluders: at.occluders,
    depth: at.depth,
    impostor,
  });
}
