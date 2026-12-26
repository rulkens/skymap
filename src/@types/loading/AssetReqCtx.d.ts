import type { Tier } from '../../../packages/shared/src/@types/data/Tier';
import type { EngineSettingsState } from '../settings/EngineSettingsState';

/**
 * AssetReqCtx: what a row's `req` may read to build its request. A row that reads a settings
 * value reloads in place when that value changes (the drift edge compares requests), so it
 * must read it here and never from a closure.
 */
export type AssetReqCtx = { readonly tier: Tier; readonly settings: EngineSettingsState };
