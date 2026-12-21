import type { BindGroupLayoutSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/BindGroupLayoutSpec';
import type { IsmTextureName } from '../../@types/IsmTextureName';

/** One orientation dispatch: the pipeline, the layout it binds, the textures it reads and writes, and the uniform it takes. */
export type OrientationStage = {
  readonly pipeline:
    | 'fieldBlurAzimuth'
    | 'fieldBlurRing'
    | 'tensor'
    | 'tensorBlurAzimuth'
    | 'tensorBlurRing'
    | 'coherence';
  readonly layout: BindGroupLayoutSpec;
  readonly src: IsmTextureName;
  readonly dst: IsmTextureName;
  readonly uniform?: 'orientationSigma' | 'mapGrid';
};
