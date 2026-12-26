import type { FieldSliceCounts } from '../../@types/FieldSliceCounts';
import type { GalaxyFieldRenderTargets } from '../../@types/GalaxyFieldRenderTargets';
import type { GalaxyFieldMixtureResult } from '../../mixture/@types/GalaxyFieldMixtureResult';
import type { HiiSegment } from '../../starFormation/@types/HiiSegment';
import type { GalaxyFieldCloudPlacementReadback } from './GalaxyFieldCloudPlacementReadback';
import type { GalaxyFieldDigVeilPlacementReadback } from './GalaxyFieldDigVeilPlacementReadback';
import type { GalaxyFieldDustPlacementReadback } from './GalaxyFieldDustPlacementReadback';

/**
 * Debug-only surface, driven by the tool's GPU-error probe; no production caller. Every
 * placement readback RE-dispatches from scratch, so `peekRecords` is the counterpart that sees
 * what the live `place:*` rows left. The readbacks return null until the field has synced and
 * its ISM and placement renderers are compiled; the live counts throw before the first sync.
 */
export type GalaxyFieldProbe = {
  peekRecords(buffer: 'field' | 'hii', offset: number, count: number): Promise<Float32Array>;
  requestDustPlacementReadback(opts?: {
    readonly forceGeneratorIsFluid?: boolean;
  }): Promise<GalaxyFieldDustPlacementReadback | null>;
  requestArmSpurCloudPlacementReadback(): Promise<GalaxyFieldCloudPlacementReadback | null>;
  requestArmCloudPlacementReadback(): Promise<GalaxyFieldCloudPlacementReadback | null>;
  requestDigVeilPlacementReadback(): Promise<GalaxyFieldDigVeilPlacementReadback | null>;
  /** The per-ring dust means the GPU reduced, for the CPU-versus-GPU check. */
  requestRingMeansReadback(): Promise<Float32Array>;
  /** Draws only records `first..first+count` through the REAL splat pipeline into `targets.field`, so the real fragment shader's renorm read is exercised. False before the field can draw. */
  drawFieldRange(targets: GalaxyFieldRenderTargets, first: number, count: number): boolean;
  readonly fieldCounts: FieldSliceCounts;
  readonly hiiSegments: readonly HiiSegment[];
  readonly armCloudReservation: GalaxyFieldMixtureResult['armCloudReservation'];
  readonly spurCloudReservation: GalaxyFieldMixtureResult['spurCloudReservation'];
};
