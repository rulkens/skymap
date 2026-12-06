/**
 * InterstellarDustTuningSectionContainer — the dust's DebugPanel knobs and their store boundary in
 * one file, as the Local Bubble's: the board is the shared `DebugTuningSection`. R_V is core's
 * (`settings.extinction.rv`), since the star consumers read it; this section is only its knob.
 */

import { memo, useCallback, useMemo } from 'react';
import DebugTuningSection from '../../../../components/DebugPanel/DebugTuningSection';
import { useAppDispatch, useAppSelector } from '../../../../store/hooks';
import { setExtinctionRv } from '../../../../state/settings/core/extinctionSlice';
import { selectInterstellarDust } from '../../state/interstellarDust/selectors';
import {
  writeInterstellarDust,
  writeInterstellarDustGlow,
} from '../../state/interstellarDust/slice';
import { DUST_TUNING_FIELDS } from '../data/dustTuningFields';
import type { DustTuningKey } from '../@types/DustTuningKey';

function InterstellarDustTuningSectionContainer(): React.ReactElement {
  const dispatch = useAppDispatch();
  const dust = useAppSelector(selectInterstellarDust);
  const rv = useAppSelector((state) => state.settings.extinction.rv);

  const values = useMemo(
    (): Record<DustTuningKey, number> => ({
      glowIntensity: dust.glow.intensity,
      glowContrast: dust.glow.contrast,
      glowTrim: dust.glow.trim,
      glowDensityScale: dust.glow.densityScale,
      glowExposure: dust.glow.exposure,
      extinctionDensityScale: dust.extinctionDensityScale,
      extinctionScale: dust.extinctionScale,
      rv,
    }),
    [dust, rv],
  );

  const onSliderChange = useCallback(
    (key: DustTuningKey, value: number) => {
      switch (key) {
        case 'glowIntensity':
          return dispatch(writeInterstellarDustGlow({ intensity: value }));
        case 'glowContrast':
          return dispatch(writeInterstellarDustGlow({ contrast: value }));
        case 'glowTrim':
          return dispatch(writeInterstellarDustGlow({ trim: value }));
        case 'glowDensityScale':
          return dispatch(writeInterstellarDustGlow({ densityScale: value }));
        case 'glowExposure':
          return dispatch(writeInterstellarDustGlow({ exposure: value }));
        case 'extinctionDensityScale':
          return dispatch(writeInterstellarDust({ extinctionDensityScale: value }));
        case 'extinctionScale':
          return dispatch(writeInterstellarDust({ extinctionScale: value }));
        case 'rv':
          return dispatch(setExtinctionRv(value));
      }
    },
    [dispatch],
  );

  return (
    <DebugTuningSection
      title="Interstellar dust (tuning)"
      fields={DUST_TUNING_FIELDS}
      values={values}
      onSliderChange={onSliderChange}
    />
  );
}

export default memo(InterstellarDustTuningSectionContainer);
