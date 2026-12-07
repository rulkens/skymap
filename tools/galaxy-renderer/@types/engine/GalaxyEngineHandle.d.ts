/**
 * GalaxyEngineHandle — public API for the galaxy renderer engine. Owns the
 * WebGPU device, the generation compute pipelines, the render loop, and all
 * state mutations; consumed by the React bridge/matcher. `setParams` /
 * `setExtras` pack the generation UBO and dispatch the compute passes that
 * fill the GPU vertex buffers; their promises resolve once that work is
 * submitted to the shared queue — no CPU readback, since queue ordering
 * guarantees the buffers are filled before any later frame draws them.
 */

import type { GalaxyParams } from '../../../../src/@types/galaxy/GalaxyParams';
import type { GalaxyFieldTuning } from '../../../../src/layers/milkyWay/field/mixture/@types/GalaxyFieldTuning';
import type { GalaxyIsmMap } from '../../../../src/@types/galaxy/GalaxyIsmMap';
import type { RenderSettings } from './RenderSettings';
import type { LodSettings } from './LodSettings';
import type { ViewPose } from './ViewPose';
import type { ExtraGalaxySpec } from '../../../../src/@types/galaxy/ExtraGalaxySpec';
import type { GalaxyProbeApi } from './GalaxyProbeApi';
import type { FieldCacheStatus } from '../../../../src/layers/milkyWay/field/cache/@types/FieldCacheStatus';

export type GalaxyEngineHandle = {
  setParams(params: GalaxyParams): Promise<void>; // pack UBO, dispatch generation compute
  setRender(patch: Partial<RenderSettings & LodSettings>): void; // live, no regen
  setFieldTuning(patch: Partial<GalaxyFieldTuning>): void; // live, rebuilds fieldMixture from cached geometry
  setView(pose: Partial<ViewPose>, snap?: boolean): void; // snap: skip the damping, for a deep-link boot
  setAutoRotate(on: boolean): void;
  setLookAround(on: boolean): void; // pin the eye: a drag turns the head instead of orbiting
  setInsets(left: number, right: number): void; // CSS px of overlaid panels
  setExtras(specs: readonly ExtraGalaxySpec[]): Promise<void>; // replace all background galaxies
  step(now?: number): void; // one frame (headless / fit loop)
  sample(): Promise<{ mean: number; max: number; litPct: number; stars: number }>;
  grab(size?: number): Promise<{ S: number; data: Uint8ClampedArray }>; // see createOffscreenProbe
  getCamera(): ViewPose;
  fieldCacheStatus(): FieldCacheStatus; // the direction cache as of the last frame
  // The ISM-map generator's packed output (gas / stars / activity / dust,
  // log-polar) — see the field renderer's `ismMap` stage row.
  // Consumed by nothing but its own overlay yet; exposed for the sibling UI
  // and future consumers.
  getIsmMapTexture(): GPUTexture;
  // The same output read back to the CPU, once per generation — null until
  // the first readback lands (the field host's `createIsmMapReadbacks`).
  // Off the placement path since Task 10 — `placeDust.wesl` reads the GPU
  // texture directly; this feeds the seeding debug view and
  // `youngStars.invMeanNorm` instead.
  getIsmMapData(): GalaxyIsmMap | null;
  // Debug-only: probeGpuErrors.ts's sole entry point into every numeric-
  // validation exception this engine exposes — see GalaxyProbeApi.d.ts. No
  // production caller.
  readonly probe: GalaxyProbeApi;
  dispose(): void;
};
