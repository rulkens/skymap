import { alignedBytesPerRow } from '../../../../../utils/gpu/alignedBytesPerRow';
import { ISM_MAP_AZ } from './ismMapAz';

/** `copyTextureToBuffer` forces a 256-byte row multiple; the decode strips the padding. 8 bytes a texel: rgba16float is 4 lanes of 2 bytes. */
export const ISM_MAP_READBACK_BYTES_PER_ROW = alignedBytesPerRow(ISM_MAP_AZ * 8);
