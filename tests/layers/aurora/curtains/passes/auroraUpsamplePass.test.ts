import { describe, expect, it } from 'vitest';

import { SCENE_EARTH } from '../../../../../src/data/bodies/sceneEarth';
import { auroraPass } from '../../../../../src/layers/aurora/curtains/passes/auroraPass';
import { auroraUpsamplePass } from '../../../../../src/layers/aurora/curtains/passes/auroraUpsamplePass';

const ctx = { snapshot: { bodyStates: new Map([[SCENE_EARTH.id, {}]]) } };

const enabledWith = (mask: string, band: object | null): boolean[] => {
  const runtime = {
    jitterMaskSlot: { state: () => ({ kind: mask }) },
    band: { current: band },
  };
  return [auroraPass, auroraUpsamplePass].map((pass) =>
    pass(runtime as never).enabled({} as never, ctx as never, {} as never, 1 as never),
  );
};

// With the march off the `aurora` target is not cleared, so an upsample that still runs adds
// whatever it last held.
describe('the aurora upsample', () => {
  it.each([
    ['loading', {}],
    ['ready', null],
    ['ready', {}],
    ['error', {}],
  ])('runs exactly when the march does (mask %s, band %o)', (mask, band) => {
    const [march, upsample] = enabledWith(mask, band);
    expect(upsample).toBe(march);
  });
});
