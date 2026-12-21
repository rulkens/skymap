import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { PlanetDef } from '../../@types/PlanetDef';
import { PLANET_INSTANCE_FLOATS } from '../../data/planetInstanceFloats.constants';
import { PLANET_INSTANCE_STRIDE } from '../../data/planetInstanceStride.constants';

/**
 * Draw one planet into the current (opaque, depth-tested) pass. `instance` is 28 floats: 0..15
 * column-major MVP, 16..18 linear-RGB albedo, 20..22 sun direction in the body's local frame,
 * 24..26 camPosLocal; each vec3 is followed by one pad float. `planetIndex` is the planet's
 * `SCENE_PLANETS` index, which names its own slice of the instance buffer.
 */
export const drawPlanet: DrawFn<PlanetDef, [planetIndex: number, instance: Float32Array]> = (
  pass,
  planet,
  planetIndex,
  instance,
) => {
  const { device, pipelines, resources } = planet;
  const offset = planetIndex * PLANET_INSTANCE_STRIDE;
  device.queue.writeBuffer(resources.instances, offset, instance, 0, PLANET_INSTANCE_FLOATS);
  pass.setPipeline(pipelines.planet);
  pass.setVertexBuffer(0, resources.mesh.vertex[0]!);
  pass.setVertexBuffer(1, resources.instances, offset, PLANET_INSTANCE_STRIDE);
  pass.setIndexBuffer(resources.mesh.index, resources.mesh.indexFormat);
  pass.drawIndexed(resources.mesh.indexCount, 1);
};
