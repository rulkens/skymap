/**
 * CosmoMapWindow — `Window` widened with the optional `__cosmomap` slot the base
 * hook installer writes. A named intersection, not a global `interface Window`
 * augmentation, for the same reason as `PerfWindow`.
 */

import type { CosmoMapHook } from './CosmoMapHook';

export type CosmoMapWindow = Window & { __cosmomap?: CosmoMapHook };
