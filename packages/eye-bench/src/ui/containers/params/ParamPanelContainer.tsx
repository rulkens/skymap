/** ParamPanelContainer — store boundary for the parameter panel; hidden by `ui=0`. */
import { memo, useCallback, type ReactNode } from 'react';
import type { ActionParam } from '../../../../@types/params/ActionParam';
import type { ParamId } from '../../../../@types/params/ParamId';
import { resetCamera, resetGroup, setParam } from '../../../state/params/paramsSlice';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import ParamPanel from '../../params/ParamPanel/ParamPanel';

function ParamPanelContainer(): ReactNode {
  const dispatch = useAppDispatch();
  const values = useAppSelector((s) => s.params.values);
  const onChange = useCallback(
    (id: ParamId, value: number | boolean | string) => dispatch(setParam({ id, value })),
    [dispatch],
  );
  const onAction = useCallback(
    ({ action, group }: ActionParam) => {
      if (action === 'resetCamera') dispatch(resetCamera());
      else if (action === 'resetGroup' && group !== undefined) dispatch(resetGroup(group));
    },
    [dispatch],
  );
  if (values.ui !== true) return null;
  return <ParamPanel values={values} onChange={onChange} onAction={onAction} />;
}

export default memo(ParamPanelContainer);
