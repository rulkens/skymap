/**
 * create — the satellites Layer in dependency order: the renderers, the propagator (no worker yet),
 * then the slot that drives it. A landed sweep wakes the frame loop so it is drawn even with the
 * camera at rest.
 */
import type { LayerCoreDeps } from '../../@types/engine/layer/LayerCoreDeps';
import type { SatellitesRuntime } from './@types/SatellitesRuntime';
import { HDR_TARGET_FORMAT } from '../../data/renderTargetFormats';
import { SATELLITE_SWEEP_TIMING } from './sweep/data/satelliteSweepTiming';
import { createSatellitePickRenderer } from './points/render/satellitePickRenderer';
import { createSatellitePointRenderer } from './points/render/satellitePointRenderer';
import { SATELLITES_ENTRY } from './sources/satellites';
import { createOrbitTrailImpostorRenderer } from '../../services/gpu/renderers/bodies/render/orbitTrailImpostorRenderer';
import { createOrbitTrailRenderer } from '../../services/gpu/renderers/bodies/render/orbitTrailRenderer';
import { createSatellitePropagator } from './sweep/subsystems/createSatellitePropagator';
import { createSatellitesSlot } from './catalog/load/satellitesSlot';
import { createSimRateTracker } from './sweep/subsystems/createSimRateTracker';
import SatellitePropagationWorker from './sweep/load/satellitePropagation.worker?worker';

export async function create(deps: LayerCoreDeps): Promise<SatellitesRuntime> {
  const pickCode = deps.pickCode(SATELLITES_ENTRY.id);
  const renderer = createSatellitePointRenderer(deps.ctx.device, {
    targetFormat: HDR_TARGET_FORMAT,
  });
  const pickRenderer = createSatellitePickRenderer(deps.ctx.device);
  const orbitRenderer = createOrbitTrailRenderer(deps.ctx.device, HDR_TARGET_FORMAT);
  const orbitImpostor = createOrbitTrailImpostorRenderer(deps.ctx.device, HDR_TARGET_FORMAT);
  const propagator = createSatellitePropagator(SatellitePropagationWorker, deps.requestRender);
  let wake: ReturnType<typeof setTimeout> | null = null;
  const cancelWake = (): void => {
    if (wake !== null) clearTimeout(wake);
    wake = null;
  };
  const slot = createSatellitesSlot(propagator, renderer);
  return {
    renderer,
    pickRenderer,
    orbitRenderer,
    orbitImpostor,
    propagator,
    slot,
    simRate: createSimRateTracker(),
    pickCode,
    scheduleWake: () => {
      cancelWake();
      wake = setTimeout(() => {
        wake = null;
        deps.requestRender();
      }, SATELLITE_SWEEP_TIMING.realIntervalMs);
    },
    cancelWake,
  };
}
