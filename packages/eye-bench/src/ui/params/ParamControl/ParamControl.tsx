/** ParamControl — the one place a table row's kind picks its control, laid on the panel grid by
 * ParamRow, or alone in a fold's header (`inHeader`, a toggle's pill and swatch). */
import { memo, type ReactNode } from 'react';
import type { EyeParam } from '../../../../@types/params/EyeParam';
import type { ActionParam } from '../../../../@types/params/ActionParam';
import type { ParamId } from '../../../../@types/params/ParamId';
import type { ParamValues } from '../../../../@types/params/ParamValues';
import ActionParamRow from '../ActionParamRow/ActionParamRow';
import { paramOf } from '../../../params/utils/paramOf';
import ChoiceParamRow from '../ChoiceParamRow/ChoiceParamRow';
import ColourSwatch from '../ColourSwatch/ColourSwatch';
import SliderParamRow from '../SliderParamRow/SliderParamRow';
import ToggleParamRow from '../ToggleParamRow/ToggleParamRow';
import ValueParamRow from '../ValueParamRow/ValueParamRow';

export type ParamControlProps = {
  readonly param: EyeParam;
  /** This row's own value, so a slider drag re-renders only its row. */
  readonly value: ParamValues[ParamId];
  /** The value of the colour row a toggle names, for its swatch. */
  readonly colourValue?: ParamValues[ParamId];
  readonly onChange: (id: ParamId, value: number | boolean | string) => void;
  readonly onAction: (param: ActionParam) => void;
  /** A toggle under an off parent: greyed and inert, its value kept. */
  readonly disabled?: boolean;
  readonly inHeader?: boolean;
};

function ParamControl({
  param,
  value,
  colourValue,
  onChange,
  onAction,
  disabled,
  inHeader,
}: ParamControlProps): ReactNode {
  // The table is typed as rows (`EyeParam`), whose ids are plain strings; every row is one of its own.
  const id = param.id as ParamId;
  switch (param.kind) {
    case 'slider':
      return (
        <SliderParamRow param={param} value={value as number} onChange={(v) => onChange(id, v)} />
      );
    case 'toggle': {
      const colour = param.colour === undefined ? null : paramOf(param.colour as ParamId);
      return (
        <ToggleParamRow
          param={param}
          on={value === true}
          onChange={(on) => onChange(id, on)}
          disabled={disabled}
          inHeader={inHeader}
          swatch={
            colour?.kind === 'colour' && (
              <ColourSwatch
                label={colour.label}
                value={colourValue as string}
                defaultValue={colour.default}
                onChange={(hex) => onChange(colour.id as ParamId, hex)}
                disabled={disabled}
              />
            )
          }
        />
      );
    }
    case 'choice':
      return (
        <ChoiceParamRow
          param={param}
          value={value as string}
          onChange={(choice) => onChange(id, choice)}
        />
      );
    case 'value':
      return <ValueParamRow param={param} value={value as number | null} />;
    case 'action':
      return <ActionParamRow param={param} onRun={() => onAction(param)} />;
    case 'colour':
      // No row of its own: its swatch sits on the toggle naming it.
      return null;
  }
}

export default memo(ParamControl);
