/**
 * createIsmMapDustCdfScanDebugSample — ismMapDustCdfScan.wesl's own
 * numeric-validation exception: same shape as createArmRidgeDebugSample.ts,
 * but the fixture is real DATA (a small rgba32float texture, not baked WGSL
 * consts) — dispatchAndReadback hands the texel data straight back, so
 * probeGpuErrors.ts's CPU GalaxyIsmMap reference never hand-duplicates a
 * literal. The ring-means buffer is computed CPU-side ONCE from the SAME
 * fixture via ismMapRingMeans, so the GPU scan and the CPU reference can
 * never disagree about what the ring means ARE.
 */
import { createPlacementRenderer } from '../../../../../src/layers/milkyWay/field/placement/render/placementRenderer';
import { dispatchCdfScan } from '../../../../../src/layers/milkyWay/field/placement/render/dispatch/dispatchCdfScan';
import { placementScan } from '../../../../../src/layers/milkyWay/field/placement/resident/utils/placementScan';
import { destroyRenderer } from '../../../../../src/services/gpu/destroyRenderer';
import { ready } from '../../../../../src/services/gpu/ready';
import { compileAllSpecs } from '../../../../../src/services/gpu/compileAllSpecs';
import { ismMapRingMeans } from '../../../../../src/utils/galaxy/ismMapRingMeans';
import type { GalaxyIsmMap } from '../../../../../src/@types/galaxy/GalaxyIsmMap';

const FIXTURE_RINGS = 4;
const FIXTURE_AZ = 8;
const FIXTURE_R_MIN = 1.5;
const FIXTURE_R_MAX = 9.0;

/** Exported so `probeGpuErrors.ts`'s CPU reference dispatches the SAME cap the GPU fixture does — one literal, not two. Deliberately non-degenerate: roughly half the fixture's texels land above their own ring's mean (and get clamped), proving the cap branch fires, not just compiles. */
export const DEBUG_RING_CAP = 1.0;

/** Deterministic, non-uniform per-channel values — varied enough that the dust-channel CDF is a real (non-degenerate) monotonic ramp, not a trivial constant-weight case. */
function buildFixtureData(): Float32Array {
  const data = new Float32Array(FIXTURE_RINGS * FIXTURE_AZ * 4);
  for (let ring = 0; ring < FIXTURE_RINGS; ring++) {
    for (let az = 0; az < FIXTURE_AZ; az++) {
      const i = (ring * FIXTURE_AZ + az) * 4;
      const t = ring * FIXTURE_AZ + az;
      data[i] = 0.2 + 0.05 * t; // gas
      data[i + 1] = 0.1 * Math.sin(t) + 0.1; // stars
      data[i + 2] = 0.3 + 0.02 * ring; // activity
      data[i + 3] = 0.5 + 0.1 * Math.cos(t * 0.7) + 0.05 * ring; // dust — always > 0
    }
  }
  return data;
}

export type IsmMapDustCdfScanDebugGrid = {
  readonly rings: number;
  readonly az: number;
  readonly rMin: number;
  readonly rMax: number;
};

export type IsmMapDustCdfScanDebugSample = {
  /** Dust-weight fixture: dispatch the scan and map its prefix buffer back, alongside the raw fixture texels AND the ring cap this dispatch used — the probe's CPU reference needs both, and returning `ringCap` here (rather than a second copy of `DEBUG_RING_CAP` on the tsx/Node side, which cannot import this `?static`-importing module at all) keeps it a single literal. */
  dispatchAndReadback(): Promise<{
    readonly grid: IsmMapDustCdfScanDebugGrid;
    readonly data: readonly number[];
    readonly prefix: readonly number[];
    readonly ringCap: number;
  }>;
  dispose(): void;
};

export async function createIsmMapDustCdfScanDebugSample(
  device: GPUDevice,
): Promise<IsmMapDustCdfScanDebugSample> {
  const grid: IsmMapDustCdfScanDebugGrid = {
    rings: FIXTURE_RINGS,
    az: FIXTURE_AZ,
    rMin: FIXTURE_R_MIN,
    rMax: FIXTURE_R_MAX,
  };
  const fixtureData = buildFixtureData();

  const fixtureTexture = device.createTexture({
    label: 'galaxy:ismMapDustCdfScanFixture',
    size: [FIXTURE_AZ, FIXTURE_RINGS],
    format: 'rgba32float',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  });
  device.queue.writeTexture(
    { texture: fixtureTexture },
    fixtureData.buffer,
    { bytesPerRow: FIXTURE_AZ * 16 },
    { width: FIXTURE_AZ, height: FIXTURE_RINGS },
  );

  // The production placement renderer's own scan, on the fixture grid (the keyed buffers are sized for the full grid, which the fixture sits inside).
  const placement = createPlacementRenderer(device);
  await compileAllSpecs(placement);
  const view = ready(device, placement)!;

  // The SAME `ismMapRingMeans` production function the probe's own CPU
  // reference calls — computed once here (not re-derived per dispatch,
  // this fixture never changes) and uploaded, so the GPU scan's
  // ring-normalised branch has real ring means to read, not zeros.
  const fixtureMap: GalaxyIsmMap = { ...grid, data: fixtureData };
  const ringMeans = ismMapRingMeans(fixtureMap, (texel) => texel.dust);
  const ringMeansBuffer = device.createBuffer({
    label: 'galaxy:ismMapDustCdfScanDebugRingMeans',
    size: FIXTURE_RINGS * 4,
    usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
  });
  device.queue.writeBuffer(ringMeansBuffer, 0, Float32Array.from(ringMeans));

  const byteSize = FIXTURE_RINGS * FIXTURE_AZ * 4;
  const readbackBuffer = device.createBuffer({
    label: 'galaxy:ismMapDustCdfScanDebugReadback',
    size: byteSize,
    usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
  });

  // Debug-only, single caller (the probe) — same bare boolean guard
  // `createArmRidgeDebugSample.ts` uses to turn an accidental double-call
  // into a clear error rather than mapAsync's own 'already mapped' one.
  let inFlight = false;

  return {
    async dispatchAndReadback() {
      if (inFlight) throw new Error('ismMapDustCdfScanDebugSample: readback already in flight');
      inFlight = true;
      try {
        const enc = device.createCommandEncoder({ label: 'galaxy:ismMapDustCdfScanDebugSample' });
        const pass = enc.beginComputePass({ label: 'galaxy:ismMapDustCdfScanDebugPass' });
        dispatchCdfScan(pass, view, {
          key: 'dust',
          ismMapTexture: fixtureTexture,
          grid,
          weights: {
            kind: 'channel',
            channelWeights: { gas: 0, stars: 0, activity: 0, dust: 1 },
            ringCap: DEBUG_RING_CAP,
          },
          ringMeansBuffer,
        });
        pass.end();
        enc.copyBufferToBuffer(
          placementScan(placement, 'dust').prefix,
          0,
          readbackBuffer,
          0,
          byteSize,
        );
        device.queue.submit([enc.finish()]);

        await readbackBuffer.mapAsync(GPUMapMode.READ);
        let prefix: number[];
        try {
          prefix = Array.from(new Float32Array(readbackBuffer.getMappedRange().slice(0)));
        } finally {
          readbackBuffer.unmap();
        }
        return { grid, data: Array.from(fixtureData), prefix, ringCap: DEBUG_RING_CAP };
      } finally {
        inFlight = false;
      }
    },
    dispose(): void {
      destroyRenderer(placement);
      fixtureTexture.destroy();
      ringMeansBuffer.destroy();
      readbackBuffer.destroy();
    },
  };
}
