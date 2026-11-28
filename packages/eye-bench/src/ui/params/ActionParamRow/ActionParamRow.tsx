/** ActionParamRow — a table row of kind `action`: the shared Button. */
import type { ReactNode } from 'react';
import Button from '../../../../../shared/src/components/common/Button/Button';
import type { ActionParam } from '../../../../@types/params/ActionParam';

export type ActionParamRowProps = {
  readonly param: ActionParam;
  readonly onRun: () => void;
};

function ActionParamRow({ param, onRun }: ActionParamRowProps): ReactNode {
  return (
    <Button onClick={onRun} title={param.title}>
      {param.label}
    </Button>
  );
}

export default ActionParamRow;
