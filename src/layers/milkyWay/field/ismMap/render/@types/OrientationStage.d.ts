import type { IsmTextureName } from '../../@types/IsmTextureName';
import type { Ready } from '../../../../../../@types/rendering/Ready';
import type { IsmMapDef } from '../../@types/IsmMapDef';

/** One orientation dispatch: the pipeline, and the bind group of its layout over the textures it reads (`src`) and writes (`dst`) plus its uniforms. */
export type OrientationStage = {
  readonly pipeline:
    | 'fieldBlurAzimuth'
    | 'fieldBlurRing'
    | 'tensor'
    | 'tensorBlurAzimuth'
    | 'tensorBlurRing'
    | 'coherence';
  readonly bind: (ism: Ready<IsmMapDef>, srcTex: GPUTexture, dst: GPUTexture) => GPUBindGroup;
  readonly src: IsmTextureName;
  readonly dst: IsmTextureName;
};
