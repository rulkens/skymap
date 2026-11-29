import type { SiteFrame } from '../camera/SiteFrame';
import type { ModelPartId } from '../model/ModelPartId';

/** A scene's own length unit and frame. The camera rows, the cut and the view maths count in the
 * scene's unit (their `Mm` names are the eye's), so the cell reuses them in micrometres; only the
 * scale bar needs real metres. */
export type BenchSceneFrame = {
  /** The unit's name on the panel (the Cut position). */
  readonly unitLabel: string;
  readonly metresPerUnit: number;
  /** The orbit's centre and the cut's zero, in the renderer's frame. */
  readonly centre: readonly [number, number, number];
  /** The model's reach from its centre plus a margin: the near and far planes keep it in front. */
  readonly extent: number;
  /** The places the site arm can take the camera over at; none for a scene without them. */
  readonly sites: readonly SiteFrame[];
  /** The part tree row whose subtree the scene's Model section shows; absent, the whole tree. */
  readonly modelRoot?: ModelPartId;
};
