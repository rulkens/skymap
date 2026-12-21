/**
 * SAMPLED_BODIES — the bodies whose position comes from a loaded ephemeris track
 * instead of orbital elements; ids match `trajectoryRegistry` track ids, and
 * `sampledTracksAssetRow` loads one track per row.
 */

import type { SampledBody } from '../../@types/scene/SampledBody';
import { APP_BODY_REGISTRY } from '../../compositions/appBodies';

export const SAMPLED_BODIES: readonly SampledBody[] = APP_BODY_REGISTRY.flatMap((row) =>
  row.position.kind === 'sampled' ? [row.position.sampled] : [],
);
