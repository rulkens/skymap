import type { InterstellarDustView } from './InterstellarDustView';

/** The views that draw the dust as a volume, each the key of its look in the settings. */
export type InterstellarDustLook = Exclude<InterstellarDustView, 'extinction'>;
