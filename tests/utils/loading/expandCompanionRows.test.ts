/**
 * expandCompanionRows — the fold from `CompanionAssetRow` to a full
 * `AssetWiringRow`, run once where `createLayers` composes the asset rows. Pins
 * the derivation arithmetic and the two failure modes a chained or missing
 * parent would otherwise surface as a swallowed `TypeError` inside the demand
 * loop, starving one asset silently.
 */

import { describe, it, expect } from 'vitest';
import { expandCompanionRows } from '../../../src/utils/loading/expandCompanionRows';
import type { AssetWiringRow } from '../../../src/@types/loading/AssetWiringRow';
import type { CompanionAssetRow } from '../../../src/@types/loading/CompanionAssetRow';
import { reqCtxAt } from '../../helpers/loading/reqCtxAt';

const parent: AssetWiringRow = {
  key: 'filaments',
  slot: {} as never,
  req: ({ tier }) => ({ small: tier === 'small' }),
  demand: 'always',
  priority: 20,
};

const companion: CompanionAssetRow = {
  key: 'pgcAlias',
  slot: {} as never,
  companionOf: 'filaments',
};

describe('expandCompanionRows', () => {
  it('a companion derives req, demand and priority from its parent', () => {
    const [, expanded] = expandCompanionRows([parent, companion]);

    expect(expanded!.req(reqCtxAt('small'))).toEqual({ small: true });
    // The parent's function is reused, not re-derived — same behaviour by construction.
    expect(expanded!.req).toBe(parent.req);
    expect(expanded!.demand).toEqual({ companionOf: 'filaments' });
    expect(expanded!.priority).toBe(21);
  });

  it('a companion whose parent is absent or is itself a companion throws at expansion', () => {
    expect(() => expandCompanionRows([companion])).toThrow();

    const chained: CompanionAssetRow = {
      ...companion,
      key: 'famousStarsMeta',
      companionOf: 'pgcAlias',
    };
    expect(() => expandCompanionRows([companion, chained])).toThrow();
  });
});
