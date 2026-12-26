import { createBufferResource } from '../../../../services/gpu/resources/createBufferResource';
import { createTextureResource } from '../../../../services/gpu/resources/createTextureResource';
import { storageBuffer } from '../../../../services/gpu/resources/storageBuffer';
import type { AuroraBand } from '../../band/@types/AuroraBand';
import type { BandSeed } from '../../band/@types/BandSeed';
import {
  BAND_FRAMES,
  BAND_HEIGHT_CELLS,
  BAND_WIDTH_CELLS,
} from '../../band/data/auroraBand.constants';
import { BAND_VEC2_BYTES } from '../data/bandBake.constants';
import { BAND_FIELD_TEXTURE } from '../render/textures/bandFieldTexture';
import { BAND_FOOTPRINT_TEXTURE } from '../render/textures/bandFootprintTexture';

/** An empty band for a bake to fill. The caller owns it (`destroyAuroraBand`): it is no
 *  renderer resource, since the band drawn must outlive the next bake and the renderer. */
export function createBandOutputs(device: GPUDevice, seed: BandSeed): AuroraBand {
  const pointCount = seed.points.length / 2;
  return {
    size: [BAND_WIDTH_CELLS, BAND_HEIGHT_CELLS, BAND_FRAMES],
    field: createTextureResource(device, BAND_FIELD_TEXTURE, 'aurora-band-field'),
    footprint: createTextureResource(device, BAND_FOOTPRINT_TEXTURE, 'aurora-band-footprint'),
    linePoints: createBufferResource(
      device,
      storageBuffer(BAND_FRAMES * pointCount * BAND_VEC2_BYTES),
      'aurora-band-line-points',
    ),
    lineAttributes: createBufferResource(
      device,
      storageBuffer(seed.attributes.byteLength, { initial: seed.attributes }),
      'aurora-band-line-attributes',
    ),
    pointCount,
    vortices: seed.vortices,
  };
}
