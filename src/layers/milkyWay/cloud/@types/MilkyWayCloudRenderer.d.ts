import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { MilkyWayCloudDef } from './MilkyWayCloudDef';

/** The Milky Way point cloud as data; `drawMilkyWayCloudStars` / `drawMilkyWayCloudDust` draw it. */
export type MilkyWayCloudRenderer = Renderer<MilkyWayCloudDef>;
