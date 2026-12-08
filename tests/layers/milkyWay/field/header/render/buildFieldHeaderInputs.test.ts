/**
 * Assembly-layer contracts only — `packFieldHeaderUniforms.test.ts` already
 * pins the byte layout. What can break silently here instead is ROUTING: a
 * lane read off the wrong source object, or a tier reusing a sibling's
 * target size. Both produce a plausible-looking image, not a crash.
 */
import { describe, expect, it } from 'vitest';

import { buildFieldHeaderInputs } from '../../../../../../src/layers/milkyWay/field/header/render/buildFieldHeaderInputs';
import { deriveFrameView } from '../../../../../../tools/galaxy-renderer/src/engine/frame/deriveFrameView';
import { deriveFieldFrameLanes } from '../../../../../../src/layers/milkyWay/field/host/utils/deriveFieldFrameLanes';
import { FIELD_CALIBRATION } from '../../../../../../src/layers/milkyWay/field/data/fieldCalibration';
import { DEFAULT_RENDER_SETTINGS } from '../../../../../../tools/galaxy-renderer/src/data/defaultRenderSettings';
import { HII_TIER_KINDS } from '../../../../../../src/layers/milkyWay/field/starFormation/data/hiiTiers';
import type { HiiTier } from '../../../../../../src/layers/milkyWay/field/starFormation/@types/HiiTier';

const render = {
  ...FIELD_CALIBRATION.render,
  hiiNearFadeStart: 101,
  hiiNearFadeEnd: 102,
  starGrainWarpAmp: 103,
  hiiQuadCap: 104,
  cutFloor: 105,
  ismMapSeeding: { weight: 9, cap: 10, globalMean: 11 },
};

const { camera } = deriveFrameView({
  eye: [0, 0, 30],
  target: [0, 0, 0],
  fov: (45 * Math.PI) / 180,
  dist: 30,
  shiftX: 0.1,
  viewportPx: [1600, 900],
  render: DEFAULT_RENDER_SETTINGS,
});
const frameAt = (fade: number) =>
  deriveFieldFrameLanes({
    camera,
    exposure: DEFAULT_RENDER_SETTINGS.analyticExposure,
    fade,
    dustReachR: 5,
    outerRadius: 10,
    render,
  });
const frame = frameAt(1);

// Distinct per-tier target sizes, so a tier that reuses a sibling's (or
// `hii`'s) resolution is caught rather than passing by coincidence.
const tierTargetSizePx = Object.fromEntries(
  HII_TIER_KINDS.map((kind, i) => [kind, [200 + i, 300 + i]]),
) as Record<HiiTier, [number, number]>;

const inputsAt = (fade: number) =>
  buildFieldHeaderInputs({
    camera,
    frame: { ...frameAt(fade), youngDiscFade: 0.25 },
    render,
    model: {
      fieldCounts: { emission: 11, primary: 5, dust: 7 },
      dustHeaderLanes: {
        extinctionRgb: [0.1, 0.2, 0.3],
        noise: { tileUnits: 1, amplitude: 2, cloudOffset: 3, contrastExp: 4 },
        carve: { carve: 5, sharpness: 6, stretch: 7 },
        reachR: 5,
        detail: 8,
      },
      hiiCount: 42,
      hiiTexture: { scale: 12, contrast: 13 },
      youngStars: { contrastGamma: 14, invMeanNorm: 15 },
      armCloudReservation: { offset: 16, count: 17 },
      spurCloudReservation: { offset: 33, count: 3 },
    },
    targetSizes: {
      field: [400, 500],
      dustMap: [550, 600],
      extras: [700, 800],
      ...tierTargetSizePx,
    },
  });
const inputs = inputsAt(1);

describe('buildFieldHeaderInputs', () => {
  it('routes hii/primaryCount to the HII draw count, not the field mixture', () => {
    expect(inputs.field.emissionCount).toBe(11);
    expect(inputs.field.primaryCount).toBe(5);
    // The HII pass's own instance count, per pass, not the field's
    // primary/emission split — dustAttenuation.wesl's gate depends on this.
    expect(inputs.hii.emissionCount).toBe(42);
    expect(inputs.hii.primaryCount).toBe(42);
  });

  it('gives every HII tier its own target size, not a shared one', () => {
    for (const kind of HII_TIER_KINDS) {
      expect(inputs.tiers[kind]!.targetSizePx).toEqual(tierTargetSizePx[kind]);
    }
    // None of the tiers accidentally inherited the `hii:extras` target.
    expect(inputs.tiers.shells!.targetSizePx).not.toEqual(inputs.hii.targetSizePx);
  });

  it('keeps every real-value lane off the field header, only on hii and its tiers', () => {
    expect(inputs.field.hiiTexture).toBeUndefined();
    expect(inputs.field.youngStars).toBeUndefined();
    expect(inputs.field.starGrainWarpAmp).toBeUndefined();
    expect(inputs.field.quadCapNdc).toBeUndefined();

    expect(inputs.hii.hiiTexture).toEqual({ scale: 12, contrast: 13 });
    expect(inputs.hii.starGrainWarpAmp).toBe(103);
    expect(inputs.hii.quadCapNdc).toBe(104);
    // Every tier inherits hii's real-value lanes via the same spread.
    expect(inputs.tiers.young!.hiiTexture).toEqual({ scale: 12, contrast: 13 });
    expect(inputs.tiers.young!.quadCapNdc).toBe(104);
  });

  it("scales every header's cut floor with the caller's fade, so a fading field keeps its cut", () => {
    // The shader's cut reads only peak / floor, and the peak is linear in the
    // header's exposure: an unscaled floor thins a faded galaxy from its faint
    // structure inward.
    const faded = inputsAt(0.1);
    expect(faded.field.cutFloor).toBeCloseTo(10.5, 10);
    const headers = (of: typeof inputs) => [of.field, of.hii, of.tiers.young!, of.tiers.dig!];
    const full = headers(inputs);
    headers(faded).forEach((header, i) => {
      expect(header.exposure / header.cutFloor!).toBeCloseTo(
        full[i]!.exposure / full[i]!.cutFloor!,
        10,
      );
    });
  });

  it('zeroes the HII draw of dust it never accumulates, but keeps the shared attenuation lanes live', () => {
    expect(inputs.hii.dust!.count).toBe(0);
    expect(inputs.hii.dust!.noise).toEqual({
      tileUnits: 1,
      amplitude: 0,
      cloudOffset: 0,
      contrastExp: 1,
    });
    // extinctionRgb/slices are the two lanes dustAttenuation.wesl's
    // componentEmission actually reads, so they carry the field's real values.
    expect(inputs.hii.dust!.extinctionRgb).toEqual(inputs.field.dust!.extinctionRgb);
    expect(inputs.hii.dust!.slices).toEqual(inputs.field.dust!.slices);
  });

  it('fades the exposure of the young tier near the disc, and of no other header', () => {
    const exposure = frame.analyticExposure;
    expect(inputs.tiers.young!.exposure).toBeCloseTo(exposure * 0.25, 10);
    for (const header of [inputs.field, inputs.hii, inputs.tiers.shells!, inputs.tiers.dig!]) {
      expect(header.exposure).toBe(exposure);
    }
  });

  it('shares one camera object across field, hii and every tier', () => {
    expect(inputs.hii.camera).toBe(inputs.field.camera);
    expect(inputs.tiers.dig!.camera).toBe(inputs.field.camera);
  });

  it('routes the arm-cloud/spur-cloud renorm ranges to the field header only, as [offset, offset+count)', () => {
    expect(inputs.field.armCloudRange).toEqual({ start: 16, end: 33 });
    expect(inputs.field.spurCloudRange).toEqual({ start: 33, end: 36 });
    // Neither the HII header nor its tiers ever draw arm/spur cloud components.
    expect(inputs.hii.armCloudRange).toBeUndefined();
    expect(inputs.hii.spurCloudRange).toBeUndefined();
    expect(inputs.tiers.young!.armCloudRange).toBeUndefined();
  });
});
