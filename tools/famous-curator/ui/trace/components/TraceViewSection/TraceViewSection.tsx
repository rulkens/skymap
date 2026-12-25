import { memo, type ReactNode } from 'react';
import EyeIcon from '../../../../../../packages/shared/src/components/icons/EyeIcon/EyeIcon';
import type { TraceViewSettings } from '../../../../@types/trace/TraceViewSettings';
import SliderRow from '../../../components/SliderRow/SliderRow';
import ToolButton from '../../../components/ToolButton/ToolButton';
import { DUST_SLIDER_FIELDS } from '../../data/dustSliderFields';
import styles from './TraceViewSection.module.css';
import { VIEW_TOGGLES } from './data/viewToggles.constant';

export type TraceViewSectionProps = {
  readonly view: TraceViewSettings;
  readonly hidden: boolean;
  readonly onToggleHidden: () => void;
  readonly hasDust: boolean;
  readonly hasTrace: boolean;
  readonly onView: (patch: Partial<TraceViewSettings>) => void;
};

function TraceViewSection(props: TraceViewSectionProps): ReactNode {
  const { view, hasDust, onView } = props;
  return (
    <fieldset className={styles.root}>
      <legend>View</legend>
      <ToolButton
        icon={<EyeIcon size={16} struck={props.hidden} />}
        label="Hide drawing"
        text="Hide drawing"
        keys="Tab"
        pressed={props.hidden}
        onClick={props.onToggleHidden}
      />
      <div className={styles.toggles}>
        {VIEW_TOGGLES.map(([key, label, hint, Glyph]) => (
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
      {DUST_SLIDER_FIELDS.map(({ key, ...range }) => (
        <SliderRow
          key={key}
          {...range}
          disabled={!hasDust}
          value={view[key]}
          onChange={(e) => onView({ [key]: Number(e.target.value), dust: true })}
        />
      ))}
    </fieldset>
  );
}

export default memo(TraceViewSection);
