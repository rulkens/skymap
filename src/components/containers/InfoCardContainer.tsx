/**
 * InfoCardContainer — store boundary for the hover/selection detail card.
 *
 * Owns the selection reach (`selectHoveredFocusable`/`selectSelectedFocusable`)
 * and the focus/close dispatches, so the presentational `InfoCard` imports
 * nothing from `store/` or `state/`.
 */

import { memo, useCallback } from 'react';
import { APP_COMPOSITION } from '../../compositions/app';
import InfoCard from '../InfoCard/InfoCard';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { selectHoveredFocusable, selectSelectedFocusable } from '../../state/selection/selectors';
import { updateSelectionFocus, clearSelection } from '../../state/selection/selectionSlice';
import type { FocusableTargetBase } from '../../@types/engine/selection/FocusableTargetBase';

function InfoCardContainer(): React.ReactElement {
  const dispatch = useAppDispatch();
  const hovered = useAppSelector(selectHoveredFocusable);
  const selected = useAppSelector(selectSelectedFocusable);

  const onFocus = useCallback(
    (target: FocusableTargetBase) => dispatch(updateSelectionFocus(target.ref)),
    [dispatch],
  );
  const onClose = useCallback(() => dispatch(clearSelection()), [dispatch]);

  return (
    <InfoCard
      layers={APP_COMPOSITION.layers}
      hovered={hovered}
      selected={selected}
      onFocus={onFocus}
      onClose={onClose}
    />
  );
}

export default memo(InfoCardContainer);
