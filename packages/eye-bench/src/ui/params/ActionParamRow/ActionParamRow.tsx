/** ActionParamRow — a table row of kind `action`: the shared Button across the label and control columns. */
import type { ReactNode } from 'react';
import Button from '../../../../../shared/src/components/common/Button/Button';
import type { ActionParam } from '../../../../@types/params/ActionParam';
import styles from './ActionParamRow.module.css';

export type ActionParamRowProps = {
  readonly param: ActionParam;
  readonly onRun: () => void;
};

function ActionParamRow({ param, onRun }: ActionParamRowProps): ReactNode {
  return (
    <div className={styles.root}>
      <Button className={styles.button} onClick={onRun}>
        {param.label}
      </Button>
    </div>
  );
}

export default ActionParamRow;
