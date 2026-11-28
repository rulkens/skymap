/** ParamPanelContainer — store boundary for the parameter panel; hidden by `ui=0`. */
import { memo, useCallback, type ReactNode } from 'react';
import type { ActionParam } from '../../../../@types/params/ActionParam';
import type { ParamId } from '../../../../@types/params/ParamId';
import { foldToggled } from '../../../state/folds/foldsSlice';
import { flewTo, resetCamera, resetGroup, setParam } from '../../../state/params/paramsSlice';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import ParamPanel from '../../params/ParamPanel/ParamPanel';

function ParamPanelContainer(): ReactNode {
  const dispatch = useAppDispatch();
  const values = useAppSelector((s) => s.params.values);
  const open = useAppSelector((s) => s.folds.open);
  const onChange = useCallback(
    (id: ParamId, value: number | boolean | string) => dispatch(setParam({ id, value })),
    [dispatch],
  );
  const onAction = useCallback(
    ({ action, group }: ActionParam) => {
      if (action === 'resetCamera') dispatch(resetCamera());
      else if (action === 'flyToFovea') dispatch(flewTo('fovea'));
      else if (action === 'resetGroup' && group !== undefined) dispatch(resetGroup(group));
    },
    [dispatch],
  );
  const onToggleFold = useCallback((key: string) => dispatch(foldToggled(key)), [dispatch]);
  if (values.ui !== true) return null;
  return (
    <ParamPanel
      values={values}
      open={open}
      onChange={onChange}
      onAction={onAction}
      onToggleFold={onToggleFold}
    />
  );
}

export default memo(ParamPanelContainer);
