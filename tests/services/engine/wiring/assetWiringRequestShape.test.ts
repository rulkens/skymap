/**
 * Stable-request invariant: `sameRequest` compares `AssetWiringRow.req` values by shallow
 * equality, so a row whose `req(ctx)` allocates a fresh nested value reads as drifted on every
 * frame: a per-frame reload storm. This holds every row of the app composition to the shape the
 * demand loop depends on, at every tier, rather than trusting each row's author to remember.
 * Two calls with the same `AssetReqCtx` must compare equal, which also forces any nested value
 * to be one stable (store-owned) object.
 */
import { describe, expect, it } from 'vitest';
import { APP_COMPOSITION } from '../../../../src/compositions/app';
import { TIER_LADDER } from '../../../../packages/shared/src/data/tierLadder';
import { INITIAL_SETTINGS } from '../../../../src/state/settings/initialSettings';
import { expandCompanionRows } from '../../../../src/utils/loading/expandCompanionRows';
import { sameRequest } from '../../../../src/utils/loading/sameRequest';
import type { AssetReqCtx } from '../../../../src/@types/loading/AssetReqCtx';

// A row's `req` never reads the runtime, only its `slot:` field does; any depth of property
// access or call on this stand-in answers with itself, so every Layer's `assets` builds rows.
const runtimeStub: never = new Proxy(function () {}, {
  // A row may compare a stub value (`x > 0`), so it converts to a number.
  get: (_, key) => (key === Symbol.toPrimitive ? () => 0 : runtimeStub),
  apply: () => runtimeStub,
}) as never;

const ROWS = expandCompanionRows(
  APP_COMPOSITION.layers.flatMap((layer) => layer.assets?.(runtimeStub) ?? []),
);

describe('app composition request shape', () => {
  it('finds the composed rows', () => {
    expect(ROWS.length).toBeGreaterThan(20);
  });

  it("every row's req is stable across two calls with the same context", () => {
    for (const row of ROWS) {
      for (const tier of TIER_LADDER) {
        const ctx: AssetReqCtx = { tier, settings: INITIAL_SETTINGS };
        expect(
          sameRequest(row.req(ctx), row.req(ctx)),
          `row '${String(row.key)}' at tier '${tier}' produced an unstable req across two calls`,
        ).toBe(true);
      }
    }
  });
});
