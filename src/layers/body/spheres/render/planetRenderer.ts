/**
 * planetRenderer: flat-lit albedo planets in the opaque near-field foreground target. The
 * uploaded `uvSphereMesh` is NOT the surface: the vertex stage inflates it into a shell
 * circumscribing the body and the fragment recovers the analytic sphere per pixel
 * (`shaders/lib/analyticSphere.wesl`), as the textured sphere and `bodyPickRenderer` do, so a
 * polygon inscribed 0.2-0.4% inside the atmosphere's ground radius cannot leave a limb sliver.
 * Shading: one lambert dot against the per-instance body-local sun direction plus an ambient
 * floor. `planetsPass` draws once per body-m slab row inside ONE submit, so each planet gets its
 * OWN slice of `instances` (by its `SCENE_PLANETS` index); a shared slot would let a later row's
 * `writeBuffer` clobber an earlier.
 */

import type { PlanetRenderer } from '../@types/PlanetRenderer';
import type { PlanetRendererOptions } from '../@types/PlanetRendererOptions';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { meshBuffers } from '../../../../services/gpu/resources/meshBuffers';
import { scratch } from '../../../../services/gpu/resources/scratch';
import { vertexBuffer } from '../../../../services/gpu/resources/vertexBuffer';
import { SCENE_PLANETS } from '../../../../data/bodies/scenePlanets';
import {
  BODY_SPHERE_RINGS,
  BODY_SPHERE_SEGMENTS,
} from '../../../../data/bodies/sphereTessellation';
import { uvSphereMesh } from '../../../../utils/math/uvSphereMesh';
import { PLANET_VERTEX_LAYOUT } from './layouts/planetVertexLayout';
import { planetPipeline } from './pipelines/planetPipeline';

export function createPlanetRenderer(
  device: GPUDevice,
  opts: PlanetRendererOptions,
): PlanetRenderer {
  // Positions only: the instance record carries everything else.
  const mesh = uvSphereMesh(BODY_SPHERE_SEGMENTS, BODY_SPHERE_RINGS);
  // One vec4 column per instance field, refilled by `drawPlanet` for its one record.
  const vec4 = scratch({ floats: 4 });
  return createRenderer(
    device,
    rendererDef({
      label: 'planet',
      pipelines: { planet: planetPipeline(opts) },
      resources: {
        mesh: meshBuffers({ positions: mesh.positions, indices: mesh.indices }),
        instances: vertexBuffer(SCENE_PLANETS.length * PLANET_VERTEX_LAYOUT[1].arrayStride),
        mvp0: vec4,
        mvp1: vec4,
        mvp2: vec4,
        mvp3: vec4,
        albedo: vec4,
        sunDir: vec4,
        camPos: vec4,
      },
    }),
  );
}
