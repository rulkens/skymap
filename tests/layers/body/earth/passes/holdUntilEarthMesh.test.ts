import { describe, expect, it, vi } from 'vitest';
import { holdUntilEarthMesh } from '../../../../../src/layers/body/earth/passes/holdUntilEarthMesh';
import type { BodyRuntime } from '../../../../../src/layers/body/@types/BodyRuntime';
import type { ContentPass } from '../../../../../src/@types/engine/frame/ContentPass';

const viewOf = (hostId: string) => ({ slab: { frame: { kind: 'body-m', hostId } } }) as never;
const runtimeWith = (committed: boolean) =>
  ({ earthMeshSlot: { committed: () => (committed ? {} : null) } }) as unknown as BodyRuntime;
const pass = { name: 'p', enabled: vi.fn(() => true) } as unknown as ContentPass;

describe('holdUntilEarthMesh', () => {
  it("keeps a pass off Earth's row until the mesh commits, and leaves other rows alone", () => {
    const held = holdUntilEarthMesh(runtimeWith(false), pass);
    expect(
      held.enabled({
        state: {} as never,
        ctx: {} as never,
        view: viewOf('earth'),
        sampledDepth: null,
      }),
    ).toBe(false);
    expect(
      held.enabled({
        state: {} as never,
        ctx: {} as never,
        view: viewOf('mars'),
        sampledDepth: null,
      }),
    ).toBe(true);
    const open = holdUntilEarthMesh(runtimeWith(true), pass);
    expect(
      open.enabled({
        state: {} as never,
        ctx: {} as never,
        view: viewOf('earth'),
        sampledDepth: null,
      }),
    ).toBe(true);
  });
});
