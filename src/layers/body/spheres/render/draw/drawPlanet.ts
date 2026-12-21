import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { PlanetDef } from '../../@types/PlanetDef';
import type { PlanetInstance } from '../../@types/PlanetInstance';
import { writeVertices } from '../../../../../utils/gpu/writeVertices';
import { PLANET_VERTEX_LAYOUT } from '../layouts/planetVertexLayout';

const INSTANCE = PLANET_VERTEX_LAYOUT[1];

/**
 * Draw one planet into the current (opaque, depth-tested) pass. `planetIndex` is the planet's
 * `SCENE_PLANETS` index, which names its own slice of the instance buffer.
 */
export const drawPlanet: DrawFn<PlanetDef, [planetIndex: number, instance: PlanetInstance]> = (
  pass,
  planet,
  planetIndex,
  instance,
) => {
  const { device, pipelines, resources } = planet;
  // Columns of one record each, filled in place: a draw allocates nothing. The vec3s pad to the
  // shader's vec4 with the `w` lane left at its initial 0.
  const { mvp0, mvp1, mvp2, mvp3, albedo, sunDir, camPos } = resources;
  const { mvp } = instance;
  for (let i = 0; i < 4; i++) {
    mvp0[i] = mvp[i]!;
    mvp1[i] = mvp[4 + i]!;
    mvp2[i] = mvp[8 + i]!;
    mvp3[i] = mvp[12 + i]!;
  }
  albedo.set(instance.albedo);
  sunDir.set(instance.sunDir);
  camPos.set(instance.camPos);
  writeVertices(
    device,
    resources.instances,
    INSTANCE,
    { mvp0, mvp1, mvp2, mvp3, albedo, sunDir, camPos },
    1,
    planetIndex,
  );
  pass.setPipeline(pipelines.planet);
  pass.setVertexBuffer(0, resources.mesh.positions);
  pass.setVertexBuffer(
    1,
    resources.instances,
    planetIndex * INSTANCE.arrayStride,
    INSTANCE.arrayStride,
  );
  pass.setIndexBuffer(resources.mesh.index, resources.mesh.indexFormat);
  pass.drawIndexed(resources.mesh.indexCount, 1);
};
