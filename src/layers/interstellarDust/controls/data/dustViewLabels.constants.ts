import type { InterstellarDustView } from '../../@types/InterstellarDustView';

/** What both "View" selects print for each view. */
export const DUST_VIEW_LABELS: Readonly<Record<InterstellarDustView, string>> = {
  extinction: 'Extinction',
  glow: 'Glow',
  density: 'Density',
};
