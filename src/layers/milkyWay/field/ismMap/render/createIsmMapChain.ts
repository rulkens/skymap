/**
 * createIsmMapChain — the ISM-map generator and the eight GPU stages that hang
 * off it, built in dependency order (the orientation and ring-reduce stages
 * bind the generator's own texture/buffers) and torn down in reverse by the one
 * `dispose`. Each sub-factory owns every resource it touches, including its
 * readback staging buffers; this bundle keeps only the handles.
 */

import { ISM_MAP_RINGS } from '../data/ismMapRings';
import { createIsmMapDustCdfScan } from '../../dustCdf/render/createIsmMapDustCdfScan';
import { createIsmMapGenerator } from './createIsmMapGenerator';
import { createIsmMapOrientation } from './createIsmMapOrientation';
import { createIsmMapPlaceArmCloud } from '../../placement/render/createIsmMapPlaceArmCloud';
import { createIsmMapPlaceArmSpurCloud } from '../../placement/render/createIsmMapPlaceArmSpurCloud';
import { createIsmMapPlaceDigVeil } from '../../placement/render/createIsmMapPlaceDigVeil';
import { createIsmMapPlaceDust } from '../../placement/render/createIsmMapPlaceDust';
import { createIsmMapRingReduce } from './createIsmMapRingReduce';
import type { IsmMapChain } from '../@types/IsmMapChain';
import { ISM_MAP_AZ } from '../data/ismMapAz';

export async function createIsmMapChain(
  device: GPUDevice,
  deps: {
    readonly hdrFormat: GPUTextureFormat;
    readonly fieldUbo: GPUBuffer;
  },
): Promise<IsmMapChain> {
  const { hdrFormat, fieldUbo } = deps;

  // The orientation and ring-reduce stages bind the generator's own
  // texture/buffers, so it comes first; every stage after it is independent.
  const generator = await createIsmMapGenerator(device, { hdrFormat, fieldUbo });
  const [
    orientation,
    // GPU replacement for `ismMapRingMeans.ts`'s CPU loop — see its own header.
    ringReduce,
    // GPU replacement for `buildIsmMapDustCdf.ts`'s CPU prefix sum.
    dustCdfScan,
    // A SECOND instance of the same factory, at the same ceiling — the DIG
    // veil's own arm-biased weight table. Its OWN buffer, never sharing
    // `dustCdfScan`'s: dust's and DIG's placement dispatches are each deferred
    // independently to `stepIsmMap()`, so one shared `prefixBuffer` would let
    // whichever dispatch runs second silently overwrite the first's input.
    digCdfScan,
    // GPU replacements for `buildDustParticleCloud`, `buildArmSpurParticleCloud`,
    // `buildArmParticleCloud` and `buildDigVeil`'s placement bodies.
    placeDust,
    placeArmSpurCloud,
    placeArmCloud,
    placeDigVeil,
  ] = await Promise.all([
    createIsmMapOrientation(device, { hdrFormat, fieldUbo, sourceTexture: generator.texture }),
    createIsmMapRingReduce(device, {
      ismMapTexture: generator.texture,
      ringMeansBuffer: generator.ringMeansBuffer,
    }),
    createIsmMapDustCdfScan(device, { maxRings: ISM_MAP_RINGS, maxAz: ISM_MAP_AZ }),
    createIsmMapDustCdfScan(device, { maxRings: ISM_MAP_RINGS, maxAz: ISM_MAP_AZ }),
    createIsmMapPlaceDust(device),
    createIsmMapPlaceArmSpurCloud(device),
    createIsmMapPlaceArmCloud(device),
    createIsmMapPlaceDigVeil(device),
  ]);

  const parts = [
    generator,
    orientation,
    ringReduce,
    dustCdfScan,
    digCdfScan,
    placeDust,
    placeArmSpurCloud,
    placeArmCloud,
    placeDigVeil,
  ];

  return {
    generator,
    orientation,
    ringReduce,
    dustCdfScan,
    digCdfScan,
    placeDust,
    placeArmSpurCloud,
    placeArmCloud,
    placeDigVeil,
    dispose(): void {
      for (let i = parts.length - 1; i >= 0; i--) parts[i]!.dispose();
    },
  };
}
