/**
 * PhoneSettings — the Layers sheet's content: the Tier chip over the sections.
 * MobileSheet owns the surface and title, so no Panel chrome here.
 */

import type { ReactNode } from 'react';
import TierChipContainer from '../containers/TierChipContainer';
import { SettingsSections } from './SettingsSections';
import type { Layer } from '../../@types/engine/layer/Layer';

export type PhoneSettingsProps = {
  layers: readonly Layer<string, unknown>[];
};

function PhoneSettings({ layers }: PhoneSettingsProps): ReactNode {
  return (
    <>
      <TierChipContainer />
      <SettingsSections layers={layers} />
    </>
  );
}

export default PhoneSettings;
