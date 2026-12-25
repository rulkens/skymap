import { fake } from '../../../../helpers/fake';
/**
 * milkyWayPass — the DUST draw + the one registry row whose pick set is
 * NARROWER than its draw set. Its hit target is a disc sized from the
 * galaxy's physical radius, so the footprint grows without bound as the
 * camera closes; with the pick fold being SLAB-ordered (any NEAR0 hit beats
 * every COSMO one regardless of depth), a screen-filling backdrop would
 * swallow every click made from inside the disc.
 */

import { describe, it, expect, vi } from 'vitest';

import { milkyWayPass } from '../../../../../src/layers/milkyWay/cloud/passes/milkyWayPass';
import {
  MILKY_WAY_FADE_FULL_PX,
  MILKY_WAY_FADE_GONE_PX,
} from '../../../../../src/services/engine/galaxyGenerator/v1/milkyWayCalibration';
import { MILKY_WAY_RADIUS_MPC } from '../../../../../src/data/milkyWay/milkyWayRadiusMpc';
import { MILKY_WAY_CENTER_WORLD } from '../../../../../src/data/milkyWay/galacticCenter';
import { RECEDE_ALL_FOCUS_SPHERE } from '../../../../../src/data/selection/recedeAllFocusSphere';
import { ZERO_FOCUS } from '../../../../../src/services/engine/subsystems/recedingFocusSubsystem';
import type { FocusUniformsValue } from '../../../../../src/@types/rendering/FocusUniformsValue';

import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { EngineState } from '../../../../../src/@types/engine/state/EngineState';
import type { SlabView } from '../../../../../src/@types/engine/frame/SlabView';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { MilkyWayRuntime } from '../../../../../src/layers/milkyWay/@types/MilkyWayRuntime';
import type { MilkyWayRenderer } from '../../../../../src/layers/milkyWay/@types/MilkyWayRenderer';

// Neither `enabled` nor `pickEnabled` reads `view` — both derive their answer
// from ctx/state alone — so an opaque stub satisfies the 3-arg signature.
const VIEW_STUB = {} as unknown as SlabView;

// `enabled`/`pickEnabled` never touch the runtime — only `draw`/`drawPick`
// read `cloud`/`cloudRenderer`/`pickRenderer` — so an opaque stub suffices.
const PASS = milkyWayPass({} as unknown as MilkyWayRuntime);

// Fully faded in (the handed value is 1), so both gates reduce to camera distance.
// The value is a MULTIPLIER in `deriveMilkyWayCloudAlpha`: 0 makes every case vacuously
// unpickable.
const stateFor = (renderer: MilkyWayRenderer): EngineState =>
  fake<EngineState>({ settings: { milkyWay: { enabled: true, renderer } } });
const STATE = stateFor('v1');

// 720-px viewport, 60° fovY, tangent-exact.
const MW_PX_PER_RAD = 720 / (2 * Math.tan(Math.PI / 3 / 2));

function makeCtx(camPos: Readonly<Vec3>, focus: FocusUniformsValue = ZERO_FOCUS): FrameView {
  return {
    snapshot: { nowMs: 0, focusBlend: focus.blend, focusPickId: null, focus },
    cam: { distance: Math.hypot(...camPos) },
    drawCamPos: camPos,
    drawPxPerRad: MW_PX_PER_RAD,
    canvasSize: { width: 1280, height: 720 },
    viewportPx: [1280, 720],
  } as unknown as FrameView;
}

describe('milkyWayPass pick vs draw', () => {
  it('a focus sphere that leaves the disc outside takes it out of the pick, not the draw', () => {
    const outside = [0, 0, 0.15] as const satisfies Vec3;
    const recedeAll = makeCtx(outside, { ...RECEDE_ALL_FOCUS_SPHERE, blend: 1 });
    expect(
      PASS.enabled({ state: STATE, ctx: recedeAll, view: VIEW_STUB, fade: 1, sampledDepth: null }),
    ).toBe(true);
    expect(
      PASS.pickEnabled!({
        state: STATE,
        ctx: recedeAll,
        view: VIEW_STUB,
        fade: 1,
        sampledDepth: null,
      }),
    ).toBe(false);

    // A sphere holding the Galactic Centre leaves it a target.
    const holding = {
      center: MILKY_WAY_CENTER_WORLD,
      apparentRadiusMpc: 1,
      physicalRadiusMpc: 0.5,
    };
    const inside = makeCtx(outside, { ...holding, blend: 1 });
    expect(
      PASS.pickEnabled!({
        state: STATE,
        ctx: inside,
        view: VIEW_STUB,
        fade: 1,
        sampledDepth: null,
      }),
    ).toBe(true);
  });

  it('keeps drawing but stops taking clicks once the camera is inside the disc', () => {
    // Well inside the impostor: the disc is DRAWN at full strength here.
    const inside = makeCtx([0, 0, 0.02]);
    expect(
      PASS.enabled({ state: STATE, ctx: inside, view: VIEW_STUB, fade: 1, sampledDepth: null }),
    ).toBe(true);
    expect(
      PASS.pickEnabled!({
        state: STATE,
        ctx: inside,
        view: VIEW_STUB,
        fade: 1,
        sampledDepth: null,
      }),
    ).toBe(false);

    // Framing the galaxy from outside: draw and pick agree again.
    const outside = makeCtx([0, 0, 0.15]);
    expect(
      PASS.enabled({ state: STATE, ctx: outside, view: VIEW_STUB, fade: 1, sampledDepth: null }),
    ).toBe(true);
    expect(
      PASS.pickEnabled!({
        state: STATE,
        ctx: outside,
        view: VIEW_STUB,
        fade: 1,
        sampledDepth: null,
      }),
    ).toBe(true);
  });

  it('stays unpickable wherever the disc is invisible', () => {
    // `pickEnabled` composes over the cloud's alpha rather than restating its terms, so
    // an invisible disc cannot come back as a click target. A dissolved disc is handed 0
    // (the distance bands are core's).
    const outside = makeCtx([0, 0, 0.15]);
    expect(
      PASS.enabled({ state: STATE, ctx: outside, view: VIEW_STUB, fade: 0, sampledDepth: null }),
    ).toBe(false);
    expect(
      PASS.pickEnabled!({
        state: STATE,
        ctx: outside,
        view: VIEW_STUB,
        fade: 0,
        sampledDepth: null,
      }),
    ).toBe(false);
  });

  it('in v2 the dust draw is off but the pick impostor still picks', () => {
    const outside = makeCtx([0, 0, 0.15]);
    expect(
      PASS.enabled({
        state: stateFor('v2'),
        ctx: outside,
        view: VIEW_STUB,
        fade: 1,
        sampledDepth: null,
      }),
    ).toBe(false);
    expect(
      PASS.pickEnabled!({
        state: stateFor('v2'),
        ctx: outside,
        view: VIEW_STUB,
        fade: 1,
        sampledDepth: null,
      }),
    ).toBe(true);
  });
});

// Fade-band camera distances derived from the calibration knobs. Inverting
// apparentDiameterPx: the disc (diameter 2·R) spans exactly `px` on screen
// at distance 2·R·pxPerRad / px.
const MW_FULL_DIST_MPC = (2 * MILKY_WAY_RADIUS_MPC * MW_PX_PER_RAD) / MILKY_WAY_FADE_FULL_PX;
const MW_GONE_DIST_MPC = (2 * MILKY_WAY_RADIUS_MPC * MW_PX_PER_RAD) / MILKY_WAY_FADE_GONE_PX;

describe('milkyWayPass.enabled — apparent-size band', () => {
  it('returns true when the disc is above the FULL apparent size', () => {
    // Half the FULL-threshold distance → apparent diameter is twice
    // MILKY_WAY_FADE_FULL_PX, safely full-alpha. Both gates pass.
    const ctx = makeCtx([0, 0, MW_FULL_DIST_MPC / 2]);
    expect(PASS.enabled({ state: STATE, ctx, view: VIEW_STUB, fade: 1, sampledDepth: null })).toBe(
      true,
    );
  });

  it('returns false once the disc shrinks past the GONE apparent size (no empty render pass)', () => {
    // Twice the GONE-threshold distance → apparent diameter is half
    // MILKY_WAY_FADE_GONE_PX, safely past the band → alpha 0. Gating in
    // `enabled` (not just `draw`) skips the empty beginRenderPass +
    // timestamp-write on the split-encoder path.
    const ctx = makeCtx([MW_GONE_DIST_MPC * 2, 0, 0]);
    expect(PASS.enabled({ state: STATE, ctx, view: VIEW_STUB, fade: 1, sampledDepth: null })).toBe(
      false,
    );
  });
});
