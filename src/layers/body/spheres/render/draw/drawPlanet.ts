import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { PlanetDef } from '../../@types/PlanetDef';
import type { PlanetInstance } from '../../@types/PlanetInstance';
import { writeVertices } from '../../../../../utils/gpu/writeVertices';
import { PLANET_VERTEX_LAYOUT } from '../layouts/planetVertexLayout';

const INSTANCE = PLANET_VERTEX_LAYOUT[1];

const padded = (v: Readonly<[number, number, number]>) => [v[0], v[1], v[2], 0];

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
  const { mvp } = instance;
  writeVertices(
    device,
    resources.instances,
    INSTANCE,
    {
      mvp0: [mvp[0]!, mvp[1]!, mvp[2]!, mvp[3]!],
      mvp1: [mvp[4]!, mvp[5]!, mvp[6]!, mvp[7]!],
      mvp2: [mvp[8]!, mvp[9]!, mvp[10]!, mvp[11]!],
      mvp3: [mvp[12]!, mvp[13]!, mvp[14]!, mvp[15]!],
      albedo: padded(instance.albedo),
      sunDir: padded(instance.sunDir),
      camPos: padded(instance.camPos),
    },
    1,
    planetIndex,
  );
  pass.setPipeline(pipelines.planet);
  pass.setVertexBuffer(0, resources.mesh.vertex[0]!);
  pass.setVertexBuffer(
    1,
    resources.instances,
    planetIndex * INSTANCE.arrayStride,
    INSTANCE.arrayStride,
  );
  pass.setIndexBuffer(resources.mesh.index, resources.mesh.indexFormat);
  pass.drawIndexed(resources.mesh.indexCount, 1);
};
