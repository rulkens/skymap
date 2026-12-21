import type { GalaxyCatalogId } from '../../../@types/GalaxyCatalogId';
import type { ProceduralDiskInstance } from '../@types/ProceduralDiskInstance';
import type { BufferSlot } from '../../../../../@types/rendering/resources/BufferSlot';
import type { FloatScratchRecord } from '../../../../../@types/rendering/resources/FloatScratchRecord';
import type { Keyed } from '../../../../../@types/rendering/resources/Keyed';
import { packSelection } from '../../../../../data/selectionEncoding';
import {
  FLOATS_PER_INSTANCE,
  BYTES_PER_INSTANCE,
} from '../../quad/data/quadInstanceLayout.constants';
import { ensureBufferBytes } from '../../../../../services/gpu/resources/ensureBufferBytes';
import { scratchFloats } from '../../../../../services/gpu/resources/scratchFloats';

/**
 * Packs `instances` into the grown-on-demand `slot` buffer and
 * uploads them; returns the buffer. Pick ids go in as raw u32 bits (slot 6, which the pick
 * fragment bitcasts back): a local index above 2^24 is not exactly an f32.
 */
export function uploadProceduralInstances(
  device: GPUDevice,
  slot: BufferSlot,
  pool: Keyed<FloatScratchRecord, number>,
  instances: ReadonlyArray<ProceduralDiskInstance>,
  pickCodeOf: (source: GalaxyCatalogId) => number,
): GPUBuffer {
  const packed = scratchFloats(device, pool, instances.length * FLOATS_PER_INSTANCE);
  const buffer = ensureBufferBytes(device, slot, instances.length * BYTES_PER_INSTANCE);
  const packedU32 = new Uint32Array(packed.buffer);
  for (let i = 0; i < instances.length; i++) {
    const o = i * FLOATS_PER_INSTANCE;
    const ins = instances[i]!;
    packed[o + 0] = ins.x;
    packed[o + 1] = ins.y;
    packed[o + 2] = ins.z;
    packed[o + 3] = ins.sizeWorldMpc;
    packed[o + 4] = ins.axisRatio;
    packed[o + 5] = ins.positionAngleDeg;
    packedU32[o + 6] = packSelection(pickCodeOf(ins.source), ins.localIdx);
    packed[o + 7] = 0;
    packed[o + 8] = ins.colourIndex;
    packed[o + 9] = ins.crossfadeAlpha;
    packed[o + 10] = ins.procFadeOut;
    // Effective surface-brightness amplitude, pre-scaled per frame; the pick fragment ignores it.
    packed[o + 11] = ins.sbAmp;
    // The textured sibling's hi-res tuple; the reused buffer must not leak its stale bytes.
    packed[o + 12] = 0;
    packed[o + 13] = 0;
    packed[o + 14] = 0;
    packed[o + 15] = 0;
  }
  device.queue.writeBuffer(
    buffer,
    0,
    packed as GPUAllowSharedBufferSource,
    0,
    instances.length * FLOATS_PER_INSTANCE,
  );
  return buffer;
}
