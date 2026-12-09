/**
 * SettingsPanelContainer — composition boundary for the desktop settings HUD.
 * Hands `SettingsPanel` the app's Layers so no presentational file imports the composition.
 */

import { memo } from 'react';
import { APP_COMPOSITION } from '../../compositions/app';
import { SettingsPanel } from '../SettingsPanel/SettingsPanel';

function SettingsPanelContainer(): React.ReactElement {
  return <SettingsPanel layers={APP_COMPOSITION.layers} />;
}

export default memo(SettingsPanelContainer);
