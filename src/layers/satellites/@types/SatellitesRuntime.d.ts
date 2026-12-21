/**
 * The satellites Layer's whole runtime: the propagator, the dot renderer, the orbit-ring renderer
 * (its own instance, not core's) and the catalog slot.
 */
import type { AssetSlot } from '../../../../packages/shared/src/@types/loading/AssetSlot';
import type { OrbitTrailImpostorRenderer } from '../../../services/gpu/renderers/bodies/@types/OrbitTrailImpostorRenderer';
import type { OrbitTrailRenderer } from '../../../services/gpu/renderers/bodies/@types/OrbitTrailRenderer';
import type { SatellitePickRenderer } from '../points/@types/SatellitePickRenderer';
import type { SatellitePointRenderer } from '../points/@types/SatellitePointRenderer';
import type { SatellitePropagator } from '../sweep/@types/SatellitePropagator';
import type { SimRateTracker } from '../sweep/@types/SimRateTracker';

export type SatellitesRuntime = {
  readonly renderer: SatellitePointRenderer;
  readonly pickRenderer: SatellitePickRenderer;
  readonly orbitRenderer: OrbitTrailRenderer;
  /** The `orbit-trail-impostor` debug overlay, declared by the orbits pass only while it is on. */
  readonly orbitImpostor: OrbitTrailImpostorRenderer;
  readonly propagator: SatellitePropagator;
  readonly slot: AssetSlot<ArrayBuffer, void>;
  readonly simRate: SimRateTracker;
  /** The Layer's pick code; the dot stamp and the selection row both pack it. */
  readonly pickCode: number;
  /** Wakes the frame loop `SATELLITE_SWEEP_TIMING.realIntervalMs` from now (replacing a pending wake). */
  readonly scheduleWake: () => void;
  readonly cancelWake: () => void;
};
