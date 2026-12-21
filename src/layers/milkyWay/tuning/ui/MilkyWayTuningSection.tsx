/**
 * MilkyWayTuningSection — DebugPanel subsections for the Milky Way: the
 * renderer switch first, then the v1 cloud rows when the cloud draws, then the
 * field rows and dust toggle when the field draws. Dev-only; the
 * explorer-facing SettingsPanel surfaces only the visibility toggle. The copy
 * button promotes a tuned cloud session to code via `formatMilkyWayCloudTuningDefaults`.
 */

import type { ReactElement } from 'react';
import type { MilkyWaySettings } from '../../@types/MilkyWaySettings';
import type { MilkyWayFieldTuning } from '../../@types/MilkyWayFieldTuning';
import type { MilkyWayRenderer } from '../../@types/MilkyWayRenderer';
import type { MilkyWayCloudTuning } from '../../../../@types/settings/MilkyWayCloudTuning';
import {
  MILKY_WAY_CLOUD_SLIDER_FIELDS,
  milkyWayCloudSliderPatch,
} from '../data/milkyWayCloudSliderFields';
import { MILKY_WAY_FIELD_SLIDER_FIELDS } from '../data/milkyWayFieldSliderFields';
import { selectMilkyWayParts } from '../../state/milkyWay/selectors';
import { MILKY_WAY_CLOUD_TUNING_DEFAULTS } from '../../../../services/engine/galaxyGenerator/v1/milkyWayCalibration';
import { formatMilkyWayCloudTuningDefaults } from '../utils/formatMilkyWayCloudTuningDefaults';
import CopyButton from '../../../../components/common/CopyButton/CopyButton';
import DebugSection from '../../../../components/DebugPanel/DebugSection';
import DebugSegmentedRow from '../../../../components/DebugPanel/DebugSegmentedRow';
import DebugTuningSection from '../../../../components/DebugPanel/DebugTuningSection';
import toggleStyles from '../../../../components/DebugPanel/DebugOverlayToggles.module.css';
import { milkyWayFieldSliderPatch } from '../utils/milkyWayFieldSliderPatch';

export type MilkyWayTuningSectionProps = {
  milkyWay: MilkyWaySettings;
  onCloudChange: (patch: Partial<MilkyWayCloudTuning>) => void;
  onFieldChange: (patch: Partial<MilkyWayFieldTuning>) => void;
  onRendererChange: (renderer: MilkyWayRenderer) => void;
};

const RENDERERS = [
  { value: 'v1', label: 'v1' },
  { value: 'v2', label: 'v2' },
] as const satisfies readonly { value: MilkyWayRenderer; label: string }[];

export function MilkyWayTuningSection({
  milkyWay,
  onCloudChange,
  onFieldChange,
  onRendererChange,
}: MilkyWayTuningSectionProps): ReactElement {
  const parts = selectMilkyWayParts(milkyWay);
  return (
    <>
      <DebugSection title="Milky Way renderer">
        <DebugSegmentedRow
          label="renderer"
          value={milkyWay.renderer}
          options={RENDERERS}
          info="v1 draws star sprites; v2 draws the analytic field."
          onChange={onRendererChange}
        />
      </DebugSection>
      {parts.cloud && (
        <DebugTuningSection
          title="Milky Way tuning"
          fields={MILKY_WAY_CLOUD_SLIDER_FIELDS}
          values={milkyWay.cloud}
          onSliderChange={(k, v) => onCloudChange(milkyWayCloudSliderPatch(k, v))}
        >
          <CopyButton
            text={formatMilkyWayCloudTuningDefaults(
              milkyWay.cloud,
              MILKY_WAY_CLOUD_TUNING_DEFAULTS,
            )}
            label="Copy changed defaults"
            title="Paste into MILKY_WAY_CLOUD_TUNING_DEFAULTS in milkyWayCalibration.ts"
          />
        </DebugTuningSection>
      )}
      {parts.field && (
        <DebugTuningSection
          title="Milky Way field tuning"
          fields={MILKY_WAY_FIELD_SLIDER_FIELDS}
          values={{ exposure: milkyWay.field.exposure, ...milkyWay.field.divisors }}
          onSliderChange={(k, v) => onFieldChange(milkyWayFieldSliderPatch(milkyWay.field, k, v))}
        >
          <label className={toggleStyles.checkRow}>
            <input
              type="checkbox"
              checked={milkyWay.field.dust}
              onChange={(e) => onFieldChange({ dust: e.target.checked })}
            />
            <span>field dust</span>
          </label>
        </DebugTuningSection>
      )}
    </>
  );
}
