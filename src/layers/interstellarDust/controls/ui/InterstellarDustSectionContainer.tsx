/** InterstellarDustSectionContainer — store boundary for the SettingsPanel's "Interstellar dust". */

import { memo, useCallback } from 'react';
import InterstellarDustSection from './InterstellarDustSection';
import { useAppDispatch, useAppSelector } from '../../../../store/hooks';
import { selectInterstellarDust } from '../../state/interstellarDust/selectors';
import { writeInterstellarDust } from '../../state/interstellarDust/slice';
import type { LayerMainSectionProps } from '../../../../@types/engine/layer/LayerMainSectionProps';

function InterstellarDustSectionContainer({ title }: LayerMainSectionProps): React.ReactElement {
  const dispatch = useAppDispatch();
  const { enabled } = useAppSelector(selectInterstellarDust);

  const onEnabledChange = useCallback(
    (value: boolean) => dispatch(writeInterstellarDust({ enabled: value })),
    [dispatch],
  );

  return (
    <InterstellarDustSection title={title} enabled={enabled} onEnabledChange={onEnabledChange} />
  );
}

export default memo(InterstellarDustSectionContainer);
