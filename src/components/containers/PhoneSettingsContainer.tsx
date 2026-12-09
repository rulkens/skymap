/**
 * PhoneSettingsContainer — composition boundary for the phone Layers sheet.
 * Hands `PhoneSettings` the app's Layers so no presentational file imports the composition.
 */

import { memo } from 'react';
import { APP_COMPOSITION } from '../../compositions/app';
import PhoneSettings from '../SettingsPanel/PhoneSettings';

function PhoneSettingsContainer(): React.ReactElement {
  return <PhoneSettings layers={APP_COMPOSITION.layers} />;
}

export default memo(PhoneSettingsContainer);
