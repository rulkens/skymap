import { fake } from '../../../../helpers/fake';
/**
 * blackHoleMarkerPass — the far-field marker's brightness across the lens band,
 * and the pick stamp that follows the marker alone: inside the band the caption's
 * own ink box takes the click (`blackHoleLabelSource.test.ts` pins its pick).
 */

import { beforeEach, describe, it, expect, vi } from 'vitest';

import { blackHoleMarkerPass } from '../../../../../src/layers/blackHoles/markers/passes/blackHoleMarkerPass';
import { BLACK_HOLES } from '../../../../../src/layers/blackHoles/markers/data/blackHoles';
import { GALACTIC_CENTRE_ANCHOR } from '../../../../../src/data/places/galacticCentre';
import { packPickWord } from '../../../../../src/data/selectionEncoding';
import { SCALE_UNITS } from '../../../../../src/data/scaleUnits';
import { makeSlab } from '../../../../fixtures/makeSlab';
import { RECEDE_ALL_FOCUS_SPHERE } from '../../../../../src/data/selection/recedeAllFocusSphere';
import { ZERO_FOCUS } from '../../../../../src/services/engine/subsystems/recedingFocusSubsystem';
import { FOCUS_DIM_FLOOR } from '../../../../../src/data/focusDimFloor';
import type { FocusUniformsValue } from '../../../../../src/@types/rendering/FocusUniformsValue';
import type { BlackHolesRuntime } from '../../../../../src/layers/blackHoles/@types/BlackHolesRuntime';
import type { BodyGlintRenderer } from '../../../../../src/services/gpu/renderers/bodies/@types/BodyGlintRenderer';
import type { BodyState } from '../../../../../src/@types/scene/BodyState';
import type { EngineState } from '../../../../../src/@types/engine/state/EngineState';
import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { SlabView } from '../../../../../src/@types/engine/frame/SlabView';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';

const { glintSpy, pickSpy } = vi.hoisted(() => ({ glintSpy: vi.fn(), pickSpy: vi.fn() }));
beforeEach(() => {
  glintSpy.mockClear();
  pickSpy.mockClear();
});

vi.mock('../../../../../src/services/gpu/renderers/bodies/render/draw/drawBodyGlints', () => ({
  drawBodyGlints: (pass: unknown, _renderer: unknown, ...rest: unknown[]) =>
    glintSpy(pass, ...rest),
}));
vi.mock('../../../../../src/services/gpu/renderers/bodies/render/draw/drawBodyPickPoints', () => ({
  drawBodyPickPoints: (pass: unknown, _pick: unknown, args: unknown) => pickSpy(pass, args),
}));

vi.mock('../../../../../src/services/engine/frame/sceneBodyStates', () => ({
  sceneBodyStates: vi.fn(
    (): ReadonlyMap<string, BodyState> =>
      new Map([
        [
          GALACTIC_CENTRE_ANCHOR.id,
          {
            positionMpc: GALACTIC_CENTRE_ANCHOR.positionMpc,
            orientation: [1, 0, 0, 0, 1, 0, 0, 0, 1] as BodyState['orientation'],
            meanAnomalyRad: 0,
          },
        ],
      ]),
  ),
}));

const ANCHOR = GALACTIC_CENTRE_ANCHOR.positionMpc as Vec3;
// Not a catalog value: the stamp must pack the code the runtime holds.
const PICK_CODE = 37;
const HOLE_ID = packPickWord(PICK_CODE, 0);
// From Earth: R₀ from the anchor, far outside the lens band.
const FROM_EARTH: Vec3 = [0, 0, 0];
// 50 AU out: inside the band's full edge (100 AU), where the lens has taken over.
const INSIDE_BAND: Vec3 = [ANCHOR[0] + 50 * SCALE_UNITS.AU_TO_MPC, ANCHOR[1], ANCHOR[2]];

// A focus nothing lies inside: a stream's, fully faded in.
const RECEDE_ALL: FocusUniformsValue = { ...RECEDE_ALL_FOCUS_SPHERE, blend: 1 };

function makeCtx(camPos: Vec3, focus: FocusUniformsValue = ZERO_FOCUS): FrameView {
  return fake<FrameView>({
    snapshot: { focus },
    cam: { distance: 1e-6 },
    drawCamPos: camPos,
    drawPxPerRad: 600,
  });
}

function makeView(camPos: Vec3): SlabView {
  return {
    slab: makeSlab({ vp: Float64Array.from({ length: 16 }, (_, i) => i + 0.5) }),
    vp: new Float32Array(16),
    camPos,
    viewportPx: [1280, 720],
    window: { originPx: [0, 0], sizePx: [1280, 720] },
  };
}

function makeState() {
  return fake<EngineState>({ gpu: { bodyPickRenderer: {} } });
}

function makePass() {
  const markerRenderer = fake<BodyGlintRenderer>({});
  const pass = blackHoleMarkerPass(
    fake<BlackHolesRuntime>({ markerRenderer, pickCode: PICK_CODE }),
  );
  return { pass, markerRenderer };
}

const PASS_STUB = {} as GPURenderPassEncoder;

function stampedIds(camPos: Vec3, focus: FocusUniformsValue = ZERO_FOCUS): number[] {
  const { pass } = makePass();
  const state = makeState();
  const ctx = makeCtx(camPos, focus);
  if (!pass.pickEnabled!({ state, ctx, view: makeView(camPos), sampledDepth: null })) return [];
  pass.drawPick!({
    pass: PASS_STUB,
    view: makeView(camPos),
    ctx,
    state,
    renderers: {
      picks: state.gpu.bodyPickRenderer,
    } as never,
  });
  return pickSpy.mock.calls.flatMap(([, args]) =>
    (args as { points: { packedId: number }[] }).points.map((point) => point.packedId),
  );
}

describe('blackHoleMarkerPass', () => {
  it('marker brightness is full far out and zero inside the lens band', () => {
    const state = makeState();
    const far = makePass();
    far.pass.draw({
      pass: PASS_STUB,
      view: makeView(FROM_EARTH),
      ctx: makeCtx(FROM_EARTH),
      state,
      renderers: {
        markerRenderer: far.markerRenderer,
      } as never,
      sampled: {},
      sampledDepth: null,
    });
    const [, instances] = glintSpy.mock.calls[0]!;
    expect(instances).toHaveLength(1);
    expect(instances[0].brightness).toBeCloseTo(BLACK_HOLES[0]!.glintBaseIntensity, 6);
    expect(Array.from(instances[0].color)).toEqual(BLACK_HOLES[0]!.glintTint);

    const near = makePass();
    expect(
      near.pass.enabled({
        state,
        ctx: makeCtx(INSIDE_BAND),
        view: makeView(INSIDE_BAND),
        sampledDepth: null,
      }),
    ).toBe(false);
    glintSpy.mockClear();
    near.pass.draw({
      pass: PASS_STUB,
      view: makeView(INSIDE_BAND),
      ctx: makeCtx(INSIDE_BAND),
      state,
      renderers: {},
      sampled: {},
      sampledDepth: null,
    });
    expect(glintSpy).not.toHaveBeenCalled();
  });

  it('a hole inside the lens band with its marker faded is not stamped by the marker pass', () => {
    expect(stampedIds(INSIDE_BAND)).toEqual([]);
  });

  it('far-field pick follows the marker', () => {
    expect(stampedIds(FROM_EARTH)).toEqual([HOLE_ID]);
  });

  it('a focus sphere that leaves the hole outside dims its marker and takes it out of the pick', () => {
    const state = makeState();
    const { pass, markerRenderer } = makePass();
    pass.draw({
      pass: PASS_STUB,
      view: makeView(FROM_EARTH),
      ctx: makeCtx(FROM_EARTH, RECEDE_ALL),
      state,
      renderers: {
        markerRenderer,
      } as never,
      sampled: {},
      sampledDepth: null,
    });
    const [, instances] = glintSpy.mock.calls[0]!;
    expect(instances[0].brightness).toBeCloseTo(
      BLACK_HOLES[0]!.glintBaseIntensity * FOCUS_DIM_FLOOR,
      6,
    );
    expect(stampedIds(FROM_EARTH, RECEDE_ALL)).toEqual([]);
  });
});
