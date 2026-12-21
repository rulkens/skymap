import type { Renderer } from '../../../../../@types/rendering/Renderer';
import type { AtmosphereBundle } from '../../@types/AtmosphereBundle';
import type { AtmosphereDef } from '../../@types/AtmosphereDef';

/** Bindings 0-7 of the apply group; binding 8, the depth view, is added per draw. */
export function aerialApplyEntries(
  atmosphere: Renderer<AtmosphereDef>,
  bundle: Omit<AtmosphereBundle, 'aerial' | 'skyViewBindGroup'>,
): readonly GPUBindGroupEntry[] {
  const { resources } = atmosphere;
  return [
    { binding: 0, resource: { buffer: bundle.shellUniformBuffer } },
    { binding: 1, resource: resources.sampler },
    { binding: 2, resource: bundle.skyViewTex.createView() },
    { binding: 3, resource: bundle.transmittanceTex.createView() },
    // ALWAYS the placeholder strip, never the body's real ring: inside the shell `tNear` is 0,
    // far short of any seeded ring's `tRing`, so `sampleShellSegment`'s ring-in-front branch
    // (`tRing > 0 && tRing < tNear`) is unreachable, which keeps this group keyed on the depth view alone.
    { binding: 4, resource: resources.placeholderRing.createView() },
    { binding: 5, resource: { buffer: bundle.scatteringBuffer } },
    { binding: 6, resource: resources.froxelInScatter.createView() },
    { binding: 7, resource: resources.froxelTransmittance.createView() },
  ];
}
