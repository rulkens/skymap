import { fake } from '../../../../helpers/fake';
import { describe, expect, it, vi } from 'vitest';
import { holdUntilEarthMesh } from '../../../../../src/layers/body/earth/passes/holdUntilEarthMesh';
import { SCALE_UNITS } from '../../../../../src/data/scaleUnits';
import type { BodyRuntime } from '../../../../../src/layers/body/@types/BodyRuntime';
import type { ContentPass } from '../../../../../src/@types/engine/frame/ContentPass';

const viewOf = (hostId: string) => ({ slab: { frame: { kind: 'body-m', hostId } } }) as never;
const runtimeWith = (committed: boolean) =>
  ({ earthMeshSlot: { committed: () => (committed ? {} : null) } }) as unknown as BodyRuntime;
const pass = fake<ContentPass>({ name: 'p', enabled: vi.fn(() => true) });

// Camera this far from Earth's centre, at 1000 px per radian: 1e7 m is ~1300 px, 1e11 m ~0.13 px.
const ctxAt = (distanceM: number) =>
  ({
    drawCamPos: [distanceM * SCALE_UNITS.M_TO_MPC, 0, 0],
    drawPxPerRad: 1000,
    snapshot: { bodyStates: new Map([['earth', { positionMpc: [0, 0, 0] }]]) },
  }) as never;
const enabled = (held: ContentPass, hostId: string, distanceM = 1e7) =>
  held.enabled({
    state: {} as never,
    ctx: ctxAt(distanceM),
    view: viewOf(hostId),
    sampledDepth: null,
  });

describe('holdUntilEarthMesh', () => {
  it("keeps a pass off Earth's row until the mesh commits, and leaves other rows alone", () => {
    const held = holdUntilEarthMesh(runtimeWith(false), pass);
    expect(enabled(held, 'earth')).toBe(false);
    expect(enabled(held, 'mars')).toBe(true);
    expect(enabled(holdUntilEarthMesh(runtimeWith(true), pass), 'earth')).toBe(true);
  });

  it("keeps a pass off Earth's row while Earth is a glint", () => {
    expect(enabled(holdUntilEarthMesh(runtimeWith(true), pass), 'earth', 1e11)).toBe(false);
  });
});
