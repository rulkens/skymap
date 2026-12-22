import type { JobFn } from '../../../../../@types/rendering/JobFn';
import type { AuroraDef } from '../../@types/AuroraDef';
import { CURTAIN_FLIPBOOK } from '../../data/curtainFlipbook.constants';
import { bytesOfBase64 } from '../../../../../utils/data/bytesOfBase64';

/** Fills the pleat strip: a 3D texture, which a texture spec's initial contents cannot say. */
export const uploadCurtainFlipbook: JobFn<AuroraDef, [], void> = async (aurora) => {
  const { width, height, frames, base64 } = CURTAIN_FLIPBOOK;
  aurora.device.queue.writeTexture(
    { texture: aurora.resources.flipbook },
    bytesOfBase64(base64),
    { bytesPerRow: width, rowsPerImage: height },
    [width, height, frames],
  );
};
