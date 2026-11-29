/** ParamPanelContainer — store boundary for the parameter panel and its cover; hidden by `ui=0`,
 * which unmounts it and so clears the cover. */
import { memo, useCallback, type ReactNode } from 'react';
import type { ActionParam } from '../../../../@types/params/ActionParam';
import type { ParamId } from '../../../../@types/params/ParamId';
import type { ViewCover } from '../../../../../../src/@types/layout/ViewCover';
import { coverChanged } from '../../../state/cover/coverSlice';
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
      else if (action === 'flyToGanglion') dispatch(flewTo('ganglion'));
      else if (action === 'resetGroup' && group !== undefined) dispatch(resetGroup(group));
    },
    [dispatch],
  );
  const onToggleFold = useCallback((key: string) => dispatch(foldToggled(key)), [dispatch]);
  const onCover = useCallback(
    (cover: ViewCover | null) => dispatch(coverChanged(cover)),
    [dispatch],
  );
  if (values.ui !== true) return null;
  return (
    <ParamPanel
      values={values}
      open={open}
      onChange={onChange}
      onAction={onAction}
      onToggleFold={onToggleFold}
      onCover={onCover}
    />
  );
}

export default memo(ParamPanelContainer);
