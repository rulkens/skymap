/**
 * GalaxyEngineOptions — initialization configuration for the engine,
 * including optional callbacks for lifecycle events (perf, stats generation).
 */

import type { EngineStats } from './EngineStats';
import type { FieldCacheStatus } from '../../../../src/layers/milkyWay/field/cache/@types/FieldCacheStatus';
import type { MilkyWayFadeReadout } from './MilkyWayFadeReadout';
import type { OrientationDiagnostics } from './OrientationDiagnostics';
import type { PerfReport } from './PerfReport';

export type GalaxyEngineOptions = {
  readonly autoRotate?: boolean; // default true, as in the spike
  readonly onPerf?: (report: PerfReport) => void; // every 0.5 s from the rAF loop
  readonly onStats?: (stats: EngineStats) => void; // after each setParams
  // Faster than the perf cadence: the fade tracks the camera, so at 0.5 s a
  // wheel-zoom would land long before the numbers explaining it did.
  readonly onFade?: (readout: MilkyWayFadeReadout) => void; // every 0.1 s from the rAF loop
  readonly onFieldCache?: (status: FieldCacheStatus) => void; // on the fade cadence, only when it moved
  // Event-driven, not timed: fires once per orientation readback landing,
  // which a sigma/elongation drag reaches by way of the orientation
  // redispatch — see createGalaxyModel.ts's `noteOrientationRebuilt`.
  readonly onOrientationDiagnostics?: (diagnostics: OrientationDiagnostics) => void;
};
