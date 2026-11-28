/** ParamSelect — the app's shared Select over a choice row's options, named by the row's label. */
import type { ReactNode } from 'react';
import Select from '../../../../../../src/components/common/Select/Select';
import type { ChoiceParam } from '../../../../@types/params/ChoiceParam';

export type ParamSelectProps = {
  readonly param: ChoiceParam;
  readonly value: string;
  readonly onChange: (value: string) => void;
};

function ParamSelect({ param, value, onChange }: ParamSelectProps): ReactNode {
  return (
    <Select
      value={value}
      options={param.options.map((option) => option.value)}
      labels={Object.fromEntries(param.options.map((option) => [option.value, option.label]))}
      onChange={onChange}
      aria-label={param.label}
    />
  );
}

export default ParamSelect;
