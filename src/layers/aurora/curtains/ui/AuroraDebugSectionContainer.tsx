import { memo, type ReactElement } from 'react';
import { useAppDispatch, useAppSelector } from '../../../../store/hooks';
import { selectEngineFacts } from '../../../../state/engine/selectors';
import { selectAurora } from '../../state/aurora/selectors';
import {
  resetAuroraTuning,
  setAuroraBandParams,
  setAuroraSheetLight,
  setAuroraDebugView,
  setAuroraPreviewFollows,
  setAuroraPreviewPan,
  setAuroraPreviewStage,
  setAuroraPreviewZoom,
} from '../../state/aurora/slice';
import AuroraDebugSection from './AuroraDebugSection';

/**
 * The aurora section's store boundary. A knob writes to the store as it moves: each write
 * re-bakes the band on the GPU. The sheet's light is read by the march and bakes nothing.
 */
function AuroraDebugSectionContainer(): ReactElement {
  const dispatch = useAppDispatch();
  const settings = useAppSelector(selectAurora);
  const facts = useAppSelector((state) => selectEngineFacts(state).aurora);

  return (
    <AuroraDebugSection
      settings={settings}
      facts={facts}
      onDebugViewChange={(view) => dispatch(setAuroraDebugView(view))}
      onPreviewFollowsChange={(follows) => dispatch(setAuroraPreviewFollows(follows))}
      onPreviewStageChange={(stage) => dispatch(setAuroraPreviewStage(stage))}
      onPreviewZoomChange={(zoom) => dispatch(setAuroraPreviewZoom(zoom))}
      onPreviewPanChange={(pan) => dispatch(setAuroraPreviewPan(pan))}
      onBandChange={(params) => dispatch(setAuroraBandParams(params))}
      onSheetChange={(light) => dispatch(setAuroraSheetLight(light))}
      onReset={() => dispatch(resetAuroraTuning())}
    />
  );
}

export default memo(AuroraDebugSectionContainer);
