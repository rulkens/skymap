/**
 * glintHandoffPass — a resolved body's dot, fading over it. Pinned: the under-composite glint
 * pass and this one split the bodies with no overlap, the dot is never pick-stamped beside its
 * sphere, and a nearer body hides it (it draws after the composite, so nothing else would).
 */

import { describe, it, expect, vi } from 'vitest';

import { glintHandoffPass } from '../../../../../src/services/engine/frame/passes/glintHandoffPass';
import { sceneBodyPartition } from '../../../../../src/services/engine/frame/sceneBodyPartition';
import { sceneBodyStates } from '../../../../../src/services/engine/frame/sceneBodyStates';
import { sceneOccluderBodies } from '../../../../../src/services/engine/frame/sceneOccluderBodies';
import { drawBodyGlintPoints } from '../../../../../src/services/engine/frame/drawBodyGlintPoints';
import { initialState } from '../../../../../src/layers/starCatalog/state/starCatalogs/initialState';
import { SCALE_UNITS } from '../../../../../src/data/scaleUnits';
import { asSceneBodyId } from '../../../../../src/utils/scene/asSceneBodyId';
import { seededBodyStates } from '../../../../helpers/frame/seededBodyStates';
import { positionedBodiesOf } from '../../../../helpers/frame/positionedBodiesOf';
import { makeSlab } from '../../../../fixtures/makeSlab';
import type { PlanetBody } from '../../../../../src/@types/scene/PlanetBody';
import type { BodyState } from '../../../../../src/@types/scene/BodyState';
import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { SlabView } from '../../../../../src/@types/engine/frame/SlabView';
import type { EngineState } from '../../../../../src/@types/engine/state/EngineState';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';

vi.mock('../../../../../src/services/engine/frame/drawBodyGlintPoints', () => ({
  drawBodyGlintPoints: vi.fn(),
}));
vi.mock('../../../../../src/services/engine/frame/sceneBodyStates', () => ({
  sceneBodyStates: vi.fn(),
}));
vi.mock('../../../../../src/services/engine/frame/sceneOccluderBodies', () => ({
  sceneOccluderBodies: vi.fn(),
}));

const KM = SCALE_UNITS.KM_TO_MPC;
const CAM: Vec3 = [1_000_000 * KM, 0, 0];
const PX_PER_RAD = 623;
// 1e5 km beyond the camera, so lit: 400 km subtends ~5 px, 160 km ~2 px.
const POSITION: Vec3 = [1_100_000 * KM, 0, 0];

const body = (id: string, radiusM: number): PlanetBody => ({
  id: asSceneBodyId(id),
  label: id,
  captionKind: 'planet',
  surface: { datumRadiusM: radiusM, reliefM: [0, 0] },
  albedo: [0.8, 0.8, 0.8],
  resolvePx: 3,
});
const RESOLVED = body('saturn', 400_000);
const UNRESOLVED = body('rhea', 160_000);

const STATE = {
  gpu: {},
  settings: { starCatalogs: initialState },
} as unknown as EngineState;

function makeCtx(): FrameView {
  // Over the seeded states: the backdrop fade reads the Sun's.
  const states = new Map<string, BodyState>(seededBodyStates(0, []));
  for (const b of [RESOLVED, UNRESOLVED]) states.set(b.id, { positionMpc: POSITION } as BodyState);
  vi.mocked(sceneBodyStates).mockReturnValue(states);
  return {
    snapshot: { sceneBodies: positionedBodiesOf([RESOLVED, UNRESOLVED], states) },
    drawCamPos: CAM,
    drawPxPerRad: PX_PER_RAD,
  } as unknown as FrameView;
}

const VIEW = { slab: makeSlab(), camPos: CAM, viewportPx: [1280, 720] } as unknown as SlabView;

/** The ids of the bodies the pass hands to the dot drawing. */
function drawnBy(occluders: ReturnType<typeof sceneOccluderBodies>): string[] {
  vi.mocked(sceneOccluderBodies).mockReturnValue(occluders);
  vi.mocked(drawBodyGlintPoints).mockClear();
  const renderer = {};
  glintHandoffPass.draw({
    pass: {} as GPURenderPassEncoder,
    view: VIEW,
    ctx: makeCtx(),
    state: STATE,
    renderers: { renderer } as never,
    sampled: {},
    sampledDepth: null,
  });
  return vi.mocked(drawBodyGlintPoints).mock.calls[0]![2].map((b) => b.id);
}

describe('glintHandoffPass', () => {
  it('takes Earth and the resolved bodies, and leaves the unresolved ones to their Layer', () => {
    expect(drawnBy([])).toEqual(['earth', 'saturn']);
    const { glints } = sceneBodyPartition(
      STATE,
      makeCtx(),
      new Set(['saturn', 'rhea']),
      () => false,
    );
    expect(glints.map((b) => b.id)).toEqual(['rhea']);
    expect(glintHandoffPass.drawPick).toBeUndefined();
  });

  it('leaves out a body behind a nearer one', () => {
    const between: Vec3 = [(CAM[0] + POSITION[0]) / 2, 0, 0];
    expect(drawnBy([{ positionMpc: between, radiusM: 1e6, outerRadiusM: 1e6 }])).not.toContain(
      'saturn',
    );
  });

  it('is not hidden by its own body', () => {
    expect(drawnBy([{ positionMpc: POSITION, radiusM: 400_000, outerRadiusM: 400_000 }])).toContain(
      'saturn',
    );
  });
});
