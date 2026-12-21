import type { AssetReqCtx } from '../../../src/@types/loading/AssetReqCtx';
import type { Tier } from '../../../packages/shared/src/@types/data/Tier';

/** An `AssetReqCtx` at `tier` with empty settings, for rows whose `req` reads only the tier. */
export const reqCtxAt = (tier: Tier): AssetReqCtx => ({ tier, settings: {} as never });
