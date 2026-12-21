import type { Resourced } from '../../../../../@types/rendering/Resourced';
import type { FieldHeaderInput } from '../../header/@types/FieldHeaderInput';
import type { HiiTier } from '../../starFormation/@types/HiiTier';
import type { Renderer } from '../../../../../@types/rendering/Renderer';
import type { IsmMapDef } from '../../ismMap/@types/IsmMapDef';
import type { FieldFrameTextures } from './FieldFrameTextures';
import type { FieldFramePlan } from '../../@types/FieldFramePlan';
import type { FieldSliceCounts } from '../../@types/FieldSliceCounts';
import type { FieldTargetId } from '../../@types/FieldTargetId';
import type { GalaxyFieldRenderTargets } from '../../@types/GalaxyFieldRenderTargets';
import type { HiiSegment } from '../../starFormation/@types/HiiSegment';

/** Everything one view's field encode reads that the renderer does not own. */
export type FieldFrameEncodeArgs = {
  readonly plan: FieldFramePlan;
  readonly targets: GalaxyFieldRenderTargets;
  readonly ism: Resourced<IsmMapDef>;
  readonly textures: FieldFrameTextures;
  readonly headers: {
    readonly field: FieldHeaderInput;
    readonly hii: FieldHeaderInput;
    readonly tiers: Readonly<Record<HiiTier, FieldHeaderInput>>;
  };
  readonly fieldCounts: FieldSliceCounts;
  readonly hiiSegments: readonly HiiSegment[];
  /** Whether the JWST dust view's weight is above 0: the view's pass encodes only then. */
  readonly dustViewWanted: boolean;
  readonly timestampWrites?: (id: FieldTargetId) => GPURenderPassTimestampWrites | undefined;
};
