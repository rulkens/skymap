import type { DustTransmitTarget } from '../dust/@types/DustTransmitTarget';
import type { FieldTarget } from './FieldTarget';
import type { AppFieldTargetId } from './AppFieldTargetId';

/**
 * Render targets the HOST allocates and owns, one per `FieldTargetId`.
 * `dustView` is the debug JWST view's target, `extras` the background
 * extras'; the app has neither. Absent, `dustView`'s pass never encodes and
 * `extras` is never planned (`GalaxyFieldHostDeps.targetIds`). `dustTransmit`
 * follows the dust map's size and is written right after it.
 */
export type GalaxyFieldRenderTargets = Readonly<Record<AppFieldTargetId, FieldTarget>> & {
  readonly dustTransmit: DustTransmitTarget;
  readonly extras?: FieldTarget;
  readonly dustView?: FieldTarget;
};
