/**
 * fakeMeshBodyRenderer: the mesh residency of a mesh body renderer, for tests of the
 * frame code that asks which meshes are resident (and, via `probeOf`, what their probes are).
 */

import type { MeshBodyRenderer } from '../../../src/services/gpu/renderers/bodies/@types/MeshBodyRenderer';

export function fakeMeshBodyRenderer(
  resident: (id: string) => boolean = () => true,
  probeOf: (id: string) => unknown = () => null,
): MeshBodyRenderer {
  return {
    resources: {
      meshes: {
        cache: {
          has: resident,
          get: (id: string) => {
            const probe = probeOf(id) as { cube: unknown; depth: unknown } | null;
            return probe ? { probeCube: probe.cube, probeDepth: probe.depth } : undefined;
          },
        },
      },
    },
  } as unknown as MeshBodyRenderer;
}
