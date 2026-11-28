/** ParamControl — the one place a table row's kind picks its control, laid on the panel grid by ParamRow. */
import type { ReactNode } from 'react';
import type { EyeParam } from '../../../../@types/params/EyeParam';
import type { ActionParam } from '../../../../@types/params/ActionParam';
import type { ParamId } from '../../../../@types/params/ParamId';
import type { ParamValues } from '../../../../@types/params/ParamValues';
import ActionParamRow from '../ActionParamRow/ActionParamRow';
import ChoiceParamRow from '../ChoiceParamRow/ChoiceParamRow';
import SliderParamRow from '../SliderParamRow/SliderParamRow';
import ToggleParamRow from '../ToggleParamRow/ToggleParamRow';
import ValueParamRow from '../ValueParamRow/ValueParamRow';

export type ParamControlProps = {
  readonly param: EyeParam;
  readonly values: ParamValues;
  readonly onChange: (id: ParamId, value: number | boolean | string) => void;
  readonly onAction: (param: ActionParam) => void;
};

function ParamControl({ param, values, onChange, onAction }: ParamControlProps): ReactNode {
  // The table is typed as rows (`EyeParam`), whose ids are plain strings; every row is one of its own.
  const id = param.id as ParamId;
  switch (param.kind) {
    case 'slider':
      return (
        <SliderParamRow
          param={param}
          value={values[id] as number}
          onChange={(v) => onChange(id, v)}
        />
      );
    case 'toggle':
      return (
        <ToggleParamRow
          param={param}
          on={values[id] === true}
          onChange={(on) => onChange(id, on)}
        />
      );
    case 'choice':
      return (
        <ChoiceParamRow
          param={param}
          value={values[id] as string}
          onChange={(choice) => onChange(id, choice)}
        />
      );
    case 'value':
      return <ValueParamRow param={param} value={values[id] as number | null} />;
    case 'action':
      return <ActionParamRow param={param} onRun={() => onAction(param)} />;
  }
}

export default ParamControl;
