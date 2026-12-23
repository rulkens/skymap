import { memo } from 'react';
import BandIcon from '../../../../../packages/shared/src/components/icons/BandIcon/BandIcon';
import BulgeIcon from '../../../../../packages/shared/src/components/icons/BulgeIcon/BulgeIcon';
import CoverageIcon from '../../../../../packages/shared/src/components/icons/CoverageIcon/CoverageIcon';
import CurveIcon from '../../../../../packages/shared/src/components/icons/CurveIcon/CurveIcon';
import DashedCurveIcon from '../../../../../packages/shared/src/components/icons/DashedCurveIcon/DashedCurveIcon';
import DiscRingIcon from '../../../../../packages/shared/src/components/icons/DiscRingIcon/DiscRingIcon';
import DustIcon from '../../../../../packages/shared/src/components/icons/DustIcon/DustIcon';
import EyeIcon from '../../../../../packages/shared/src/components/icons/EyeIcon/EyeIcon';
import FaceOnIcon from '../../../../../packages/shared/src/components/icons/FaceOnIcon/FaceOnIcon';
import SplitPaneIcon from '../../../../../packages/shared/src/components/icons/SplitPaneIcon/SplitPaneIcon';
import type { TraceViewSettings } from '../../../@types/trace/TraceViewSettings';
import { SliderRow } from '../../components/SliderRow';
import { ToolButton } from '../../components/ToolButton';

const TOGGLES = [
  ['curves', 'Arms', 'c', CurveIcon],
  ['bands', 'Widths', 'b', BandIcon],
  ['auto', 'Automatic', 'h', DashedCurveIcon],
  ['ellipses', 'Bulge / bar', 'u', BulgeIcon],
  ['disc', 'Disc', 'i', DiscRingIcon],
  ['faceOn', 'Face-on', 'f', FaceOnIcon],
  ['polar', 'Polar view', 'e', SplitPaneIcon],
  ['coverage', 'Coverage', 'v', CoverageIcon],
  ['dust', 'Dust', 'd', DustIcon],
] as const;

type TraceViewSectionProps = {
  view: TraceViewSettings;
  hidden: boolean;
  onToggleHidden: () => void;
  hasDust: boolean;
  hasTrace: boolean;
  onView: (patch: Partial<TraceViewSettings>) => void;
};

export const TraceViewSection = memo(function TraceViewSection(props: TraceViewSectionProps) {
  const { view, hasDust, onView } = props;
  return (
    <fieldset>
      <legend>View</legend>
      <ToolButton
        icon={<EyeIcon size={16} struck={props.hidden} />}
        label="Hide drawing"
        text="Hide drawing"
        keys="Tab"
        pressed={props.hidden}
        onClick={props.onToggleHidden}
      />
      <div className="curator-toggles">
        {TOGGLES.map(([key, label, hint, Glyph]) => (
          <ToolButton
            key={key}
            icon={<Glyph size={16} />}
            label={label}
            text={label}
            keys={hint}
            pressed={view[key]}
            disabled={
              key === 'auto' ? !props.hasTrace : (key === 'dust' || key === 'coverage') && !hasDust
            }
            onClick={() => onView({ [key]: !view[key] })}
          />
        ))}
      </div>
      <SliderRow
        label="opacity"
        title="Dust opacity"
        disabled={!hasDust}
        min={0}
        max={1}
        step={0.05}
        value={view.dustOpacity}
        onChange={(e) => onView({ dustOpacity: Number(e.target.value), dust: true })}
      />
      <SliderRow
        label="wipe"
        title="Wipe the dust away from the left (w)"
        disabled={!hasDust}
        min={0}
        max={1}
        step={0.01}
        value={view.wipe}
        onChange={(e) => onView({ wipe: Number(e.target.value), dust: true })}
      />
    </fieldset>
  );
});
