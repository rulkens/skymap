import { fake } from '../../../helpers/fake';
import type { CaptureFrame } from '../../../../src/@types/engine/frame/CaptureFrame';
import type { NotReadyFrameContext } from '../../../../src/@types/engine/frame/NotReadyFrameContext';
/**
 * scheduleProbeCapture — the one-subject-per-frame pick and its face hand-off.
 *
 * `cubemapCaptureFrame` and `deriveView` are mocked
 * (`renderFrame.cubemapCaptures.test.ts`'s style; `faceViewSpec` stays real):
 * the faces here are about WHICH body, WHERE the eye sits and WHICH body row
 * rides each face — not the synthetic camera itself.
 */

import { fakeMeshBodyRenderer } from '../../../helpers/gpu/fakeMeshBodyRenderer';
import { positionedBodiesOf } from '../../../helpers/frame/positionedBodiesOf';
import { describe, it, expect, vi, beforeEach } from 'vitest';

const { cubemapCaptureFrameMock, deriveViewMock } = vi.hoisted(() => ({
  cubemapCaptureFrameMock: vi.fn(),
  deriveViewMock: vi.fn(),
}));
vi.mock('../../../../src/services/engine/frame/cubemapCaptureFrame', () => ({
  cubemapCaptureFrame: cubemapCaptureFrameMock,
}));
vi.mock('../../../../src/services/engine/frame/deriveView', () => ({
  deriveView: deriveViewMock,
}));

import { scheduleProbeCapture } from '../../../../src/services/engine/frame/scheduleProbeCapture';
import { deriveBodyStates } from '../../../../src/services/engine/frame/deriveBodyStates';
import { PROBE_REFRESH_INTERVAL_MS } from '../../../../src/data/rendering/probeRefreshIntervalMs';
import { APP_CUBEMAP_CAPTURE_REGISTRY } from '../../../../src/compositions/appCubemapCaptures';
import { SCENE_MESH_BODIES } from '../../../../src/data/bodies/sceneMeshBodies';
import { makeCubemapCaptureRuntimes } from '../../../helpers/engine/makeCubemapCaptureRuntimes';
import { makeSlab } from '../../../fixtures/makeSlab';
import type { CubeFace } from '../../../../src/@types/rendering/CubeFace';
import type { EngineState } from '../../../../src/@types/engine/state/EngineState';
import type { FrameView } from '../../../../src/@types/engine/frame/FrameView';
import type { ViewSpec } from '../../../../src/@types/engine/frame/ViewSpec';
import { asSceneBodyId } from '../../../../src/utils/scene/asSceneBodyId';
import { ALL_CUBE_FACES } from '../../../../src/data/rendering/cubemapCaptures';

const SIM_DAYS = 0;
const NOW_MS = 100_000;

// 600-px viewport, fovY 1 rad, tangent-exact.
const FIXTURE_PX_PER_RAD = 600 / (2 * Math.tan(1 / 2));

/** The camera parked at a body: the partition then resolves it as a mesh. */
function ctxAt(bodyId: string, nowMs = NOW_MS): FrameView {
  const positionMpc = deriveBodyStates(SIM_DAYS).get(asSceneBodyId(bodyId))!.positionMpc;
  return fake<FrameView>({
    snapshot: {
      bodyStates: deriveBodyStates(SIM_DAYS),
      simDays: SIM_DAYS,
      nowMs,
      meshBodies: SCENE_MESH_BODIES,
      sceneBodies: positionedBodiesOf(SCENE_MESH_BODIES, deriveBodyStates(SIM_DAYS)),
    },
    drawCamPos: positionMpc,
    drawPxPerRad: FIXTURE_PX_PER_RAD,
  });
}

const ALL_ON = (): boolean => true;

function makeState(resident: readonly string[]): EngineState {
  return fake<EngineState>({
    gpu: {
      meshBodyRenderer: fakeMeshBodyRenderer((id) => resident.includes(id)),
    },
    cubemapCaptures: makeCubemapCaptureRuntimes(),
  });
}

// Which ctx the mocked `deriveView` handed each face, so a test can tell the faces apart.
const ctxByFace = new Map<CubeFace, FrameView>();

function faceCtxWithMarsRow(face: CubeFace): FrameView {
  const ctx = fake<FrameView>({
    slabs: [makeSlab(), makeSlab({ index: 1 }), makeSlab({ index: 2 }), marsSlab(3)],
  });
  ctxByFace.set(face, ctx);
  return ctx;
}

function marsSlab(index: number) {
  return makeSlab({ index, frame: { kind: 'body-m', hostId: asSceneBodyId('mars') } });
}

/** `faceViewSpec` is real here — a mocked `deriveView` recovers the face it
 *  turned from the spec's slot, the probe row's only per-face distinguisher. */
function faceOf(spec: ViewSpec): CubeFace {
  return (spec.slot - APP_CUBEMAP_CAPTURE_REGISTRY.probe.viewSlotBase) as CubeFace;
}

describe('scheduleProbeCapture', () => {
  beforeEach(() => {
    ctxByFace.clear();
    cubemapCaptureFrameMock.mockReset();
    cubemapCaptureFrameMock.mockReturnValue(fake<CaptureFrame>({ isReady: true }));
    deriveViewMock.mockReset();
    deriveViewMock.mockImplementation((_snapshot: unknown, _cam: unknown, spec: ViewSpec) =>
      faceCtxWithMarsRow(faceOf(spec)),
    );
  });

  it('picks the drawn mesh body with the oldest refresh, one per frame', () => {
    const state = makeState(['curiosity', 'voyager1']);
    state.cubemapCaptures.probe.refreshedAtMs.set('curiosity', NOW_MS - 10_000);
    state.cubemapCaptures.probe.refreshedAtMs.set('voyager1', NOW_MS - 20_000);

    // At Curiosity only Curiosity is drawn: it is picked despite Voyager's
    // older refresh, because Voyager is not on this frame's drawn list.
    expect(
      scheduleProbeCapture({ state, captureOn: ALL_ON, ctx: ctxAt('curiosity') }),
    ).not.toBeNull();
    expect(state.cubemapCaptures.probe.subject).toBe('curiosity');
    expect(state.cubemapCaptures.probe.refreshedAtMs.get('curiosity')).toBe(NOW_MS);

    // A never-refreshed body is older than any refreshed one.
    state.cubemapCaptures.probe.refreshedAtMs.delete('voyager1');
    state.cubemapCaptures.probe.refreshedAtMs.set('curiosity', NOW_MS - 100_000);
    expect(
      scheduleProbeCapture({ state, captureOn: ALL_ON, ctx: ctxAt('voyager1') }),
    ).not.toBeNull();
    expect(state.cubemapCaptures.probe.subject).toBe('voyager1');
    expect(deriveViewMock).toHaveBeenCalledTimes(12);
  });

  it('captures nothing while the probe row is toggled off', () => {
    const state = makeState(['curiosity']);

    expect(
      scheduleProbeCapture({ state, captureOn: () => false, ctx: ctxAt('curiosity') }),
    ).toBeNull();
    expect(state.cubemapCaptures.probe.subject).toBeNull();
    expect(state.cubemapCaptures.probe.refreshedAtMs.has('curiosity')).toBe(false);
  });

  it('votes to keep ticking while a second body resolved in the same tick is still due', () => {
    // A paused, still scene wakes for nothing else, so the loser of the tie
    // would sit on a zero cube until the next input.
    const state = makeState(['whale', 'petunias']);
    const probe = state.cubemapCaptures.probe;

    expect(scheduleProbeCapture({ state, captureOn: ALL_ON, ctx: ctxAt('whale') })).not.toBeNull();
    const first = probe.subject;
    expect(probe.due).toBe(true);

    expect(
      scheduleProbeCapture({ state, captureOn: ALL_ON, ctx: ctxAt('whale', NOW_MS + 16) }),
    ).not.toBeNull();
    expect(probe.subject).not.toBe(first);
    expect(probe.due).toBe(false);
  });

  // The first capture lands before the textures do; the wake their arrival
  // renders falls inside the interval, and a still scene renders nothing after.
  it('owes a refresh after a frame that renders an older probe, none after capturing it', () => {
    const state = makeState(['curiosity']);
    const probe = state.cubemapCaptures.probe;

    expect(
      scheduleProbeCapture({ state, captureOn: ALL_ON, ctx: ctxAt('curiosity') }),
    ).not.toBeNull();
    expect(probe.refreshOwedInMs).toBeNull();

    expect(
      scheduleProbeCapture({ state, captureOn: ALL_ON, ctx: ctxAt('curiosity', NOW_MS + 500) }),
    ).toBeNull();
    expect(probe.refreshOwedInMs).toBe(PROBE_REFRESH_INTERVAL_MS - 500);

    const due = NOW_MS + PROBE_REFRESH_INTERVAL_MS;
    expect(
      scheduleProbeCapture({ state, captureOn: ALL_ON, ctx: ctxAt('curiosity', due) }),
    ).not.toBeNull();
    expect(probe.refreshOwedInMs).toBeNull();
  });

  it('refreshes nothing while every candidate is inside PROBE_REFRESH_INTERVAL_MS', () => {
    const state = makeState(['curiosity']);
    state.cubemapCaptures.probe.refreshedAtMs.set(
      'curiosity',
      NOW_MS - PROBE_REFRESH_INTERVAL_MS + 1,
    );

    expect(scheduleProbeCapture({ state, captureOn: ALL_ON, ctx: ctxAt('curiosity') })).toBeNull();
    expect(state.cubemapCaptures.probe.subject).toBeNull();
    expect(deriveViewMock).not.toHaveBeenCalled();

    expect(
      scheduleProbeCapture({ state, captureOn: ALL_ON, ctx: ctxAt('curiosity', NOW_MS + 1) }),
    ).not.toBeNull();
  });

  it("derives one frame at the body's position with the probe row's near plane, and each face at its slot base and face size — resolving the host's body-m slab in the FACE context", () => {
    const state = makeState(['curiosity']);
    const faces = scheduleProbeCapture({ state, captureOn: ALL_ON, ctx: ctxAt('curiosity') });

    expect(faces).not.toBeNull();
    expect([...faces!.keys()].sort()).toEqual([...ALL_CUBE_FACES]);
    const row = APP_CUBEMAP_CAPTURE_REGISTRY.probe;
    const curiosityMpc = deriveBodyStates(SIM_DAYS).get(asSceneBodyId('curiosity'))!.positionMpc;

    expect(cubemapCaptureFrameMock).toHaveBeenCalledTimes(1);
    expect(cubemapCaptureFrameMock.mock.calls[0]![0]).toMatchObject({
      eyeMpc: curiosityMpc,
      nearMpc: row.nearMpc,
      nowMs: NOW_MS,
      // The cube is captured in the axes the host row shades in.
      axes: deriveBodyStates(SIM_DAYS).get(asSceneBodyId('mars'))!.orientation,
    });

    expect(deriveViewMock).toHaveBeenCalledTimes(6);
    for (const call of deriveViewMock.mock.calls) {
      const spec = call[2] as ViewSpec;
      expect(spec.sizePx).toEqual({ width: row.faceSizePx, height: row.faceSizePx });
      expect(spec.slot - row.viewSlotBase).toBeGreaterThanOrEqual(0);
    }
    for (const face of ALL_CUBE_FACES) {
      const scheduled = faces!.get(face)!;
      expect(scheduled.ctx).toBe(ctxByFace.get(face));
      // Mars's row sits at index 3 in the FACE's table (the frame ctx has none).
      expect(scheduled.bodySlabs).toEqual([3]);
    }
  });

  it('derives its frame once for six faces, not once per face', () => {
    const state = makeState(['curiosity']);
    scheduleProbeCapture({ state, captureOn: ALL_ON, ctx: ctxAt('curiosity') });
    expect(cubemapCaptureFrameMock).toHaveBeenCalledTimes(1);
    expect(deriveViewMock).toHaveBeenCalledTimes(ALL_CUBE_FACES.length);
  });

  it("a hostless body's faces carry no body slab", () => {
    // Even a face whose table carries a row for the body itself: the subject
    // must not draw into its own probe.
    deriveViewMock.mockImplementation(
      (_snapshot: unknown, _cam: unknown, spec: ViewSpec) =>
        fake<FrameView>({
          slabs: [
            makeSlab(),
            makeSlab({ index: 1 }),
            makeSlab({ index: 2, frame: { kind: 'body-m', hostId: asSceneBodyId('voyager1') } }),
          ],
        }),
    );
    const state = makeState(['voyager1']);
    const faces = scheduleProbeCapture({ state, captureOn: ALL_ON, ctx: ctxAt('voyager1') });

    expect(faces).not.toBeNull();
    for (const face of ALL_CUBE_FACES) expect(faces!.get(face)!.bodySlabs).toEqual([]);
  });

  it('schedules nothing and records no refresh when the row is not ready', () => {
    // Pre-bootstrap only: nothing is recorded, so the next frame retries.
    cubemapCaptureFrameMock.mockReturnValue(fake<NotReadyFrameContext>({ isReady: false }));
    const state = makeState(['curiosity']);

    expect(scheduleProbeCapture({ state, captureOn: ALL_ON, ctx: ctxAt('curiosity') })).toBeNull();
    expect(state.cubemapCaptures.probe.subject).toBeNull();
    expect(state.cubemapCaptures.probe.refreshedAtMs.has('curiosity')).toBe(false);
    expect(deriveViewMock).not.toHaveBeenCalled();
  });
});
