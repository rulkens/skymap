import { fake } from '../fake';
import type { DeepPartial } from '../@types/DeepPartial';
import type { MeshBodyRenderer } from '../../../src/services/gpu/renderers/bodies/@types/MeshBodyRenderer';

type MeshCache = MeshBodyRenderer['resources']['meshes']['cache'];
type MeshEntry = NonNullable<ReturnType<MeshCache['get']>>;

/**
 * the mesh residency of a mesh body renderer, for tests of the
 * frame code that asks which meshes are resident (and, via `probeOf`, what their probes are).
 */
export function fakeMeshBodyRenderer(
  resident: (id: string) => boolean = () => true,
  probeOf: (id: string) => DeepPartial<{ cube: GPUTexture; depth: GPUTexture }> | null = () => null,
): MeshBodyRenderer {
  // A real Map whose lookups are the test's: residency is a predicate, not a set of ids.
  const cache: MeshCache = new Map();
  cache.has = resident;
  cache.get = (id) => {
    const probe = probeOf(id);
    return probe ? fake<MeshEntry>({ probeCube: probe.cube, probeDepth: probe.depth }) : undefined;
  };
  return fake<MeshBodyRenderer>({ resources: { meshes: { cache } } });
}
