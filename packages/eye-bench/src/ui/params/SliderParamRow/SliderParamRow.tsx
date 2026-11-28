/** SliderParamRow — a table row of kind `slider`, drawn as the shared Slider pill (the one the MCPM workbench's rows wrap). */
import type { ReactNode } from 'react';
import Slider from '../../../../../shared/src/components/common/Slider/Slider';
import type { SliderParam } from '../../../../@types/params/SliderParam';
import { formatParamValue } from '../../../params/utils/formatParamValue';
import styles from './SliderParamRow.module.css';

export type SliderParamRowProps = {
  readonly param: SliderParam;
  readonly value: number;
  readonly onChange: (value: number) => void;
};

function SliderParamRow({ param, value, onChange }: SliderParamRowProps): ReactNode {
  return (
    <div className={styles.root}>
      <Slider
        label={param.label}
        value={value}
        min={param.min}
        max={param.max}
        step={param.step}
        format={(v) => formatParamValue(param, v)}
        onChange={onChange}
      />
    </div>
  );
}

export default SliderParamRow;
