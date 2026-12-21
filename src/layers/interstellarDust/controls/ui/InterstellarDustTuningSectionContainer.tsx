import { memo, useCallback, useMemo } from 'react';
import DebugSelectRow from '../../../../components/DebugPanel/DebugSelectRow';
import DebugTuningSection from '../../../../components/DebugPanel/DebugTuningSection';
import { useAppDispatch, useAppSelector } from '../../../../store/hooks';
import { PALETTE_IDS } from '../../../../../packages/shared/src/data/volume/scalarFieldPalettes';
import type { ScalarFieldPaletteId } from '../../../../../packages/shared/src/@types/data/volume/ScalarFieldPaletteId';
import {
  setExtinctionRedness,
  setExtinctionRv,
} from '../../../../state/settings/core/extinctionSlice';
import { selectInterstellarDust } from '../../state/interstellarDust/selectors';
import {
  writeInterstellarDust,
  writeInterstellarDustExtinction,
  writeInterstellarDustLook,
} from '../../state/interstellarDust/slice';
import { DUST_TUNING_FIELDS } from '../data/dustTuningFields.constants';
import { DUST_VIEW_OPTIONS } from '../data/dustViewOptions.constants';
import { DUST_VIEW_LABELS } from '../data/dustViewLabels.constants';
import type { DustTuningKey } from '../@types/DustTuningKey';
import type { InterstellarDustView } from '../../@types/InterstellarDustView';

function InterstellarDustTuningSectionContainer(): React.ReactElement {
  const dispatch = useAppDispatch();
  const dust = useAppSelector(selectInterstellarDust);
  const extinction = useAppSelector((state) => state.settings.extinction);

  const values = useMemo(
    (): Record<DustTuningKey, number> => ({
      glowContrast: dust.glow.contrast,
      glowTrim: dust.glow.trim,
      glowDensityScale: dust.glow.densityScale,
      glowExposure: dust.glow.exposure,
      densityDensityScale: dust.density.densityScale,
      densityContrast: dust.density.contrast,
      extinctionDensityScale: dust.extinction.densityScale,
      extinctionScale: dust.extinction.scale,
      rv: extinction.rv,
      redness: extinction.redness,
    }),
    [dust, extinction],
  );

  const onViewChange = useCallback(
    (view: InterstellarDustView) => dispatch(writeInterstellarDust({ view })),
    [dispatch],
  );

  const onPaletteChange = useCallback(
    (paletteId: ScalarFieldPaletteId) =>
      dispatch(writeInterstellarDustLook({ look: 'density', patch: { paletteId } })),
    [dispatch],
  );

  const onSliderChange = useCallback(
    (key: DustTuningKey, value: number) => {
      switch (key) {
        case 'glowContrast':
          return dispatch(writeInterstellarDustLook({ look: 'glow', patch: { contrast: value } }));
        case 'glowTrim':
          return dispatch(writeInterstellarDustLook({ look: 'glow', patch: { trim: value } }));
        case 'glowDensityScale':
          return dispatch(
            writeInterstellarDustLook({ look: 'glow', patch: { densityScale: value } }),
          );
        case 'glowExposure':
          return dispatch(writeInterstellarDustLook({ look: 'glow', patch: { exposure: value } }));
        case 'densityDensityScale':
          return dispatch(
            writeInterstellarDustLook({ look: 'density', patch: { densityScale: value } }),
          );
        case 'densityContrast':
          return dispatch(
            writeInterstellarDustLook({ look: 'density', patch: { contrast: value } }),
          );
        case 'extinctionDensityScale':
          return dispatch(writeInterstellarDustExtinction({ densityScale: value }));
        case 'extinctionScale':
          return dispatch(writeInterstellarDustExtinction({ scale: value }));
        case 'rv':
          return dispatch(setExtinctionRv(value));
        case 'redness':
          return dispatch(setExtinctionRedness(value));
      }
    },
    [dispatch],
  );

  return (
    <DebugTuningSection
      title="Interstellar dust (tuning)"
      fields={DUST_TUNING_FIELDS[dust.view]}
      values={values}
      onSliderChange={onSliderChange}
      lead={
        <>
          <DebugSelectRow
            label="View"
            value={dust.view}
            options={DUST_VIEW_OPTIONS}
            labels={DUST_VIEW_LABELS}
            title="Extinction dims and reddens the stars behind the dust; glow and density draw the dust and leave the stars undimmed"
            onChange={onViewChange}
          />
          {dust.view === 'density' && (
            <DebugSelectRow
              label="Palette"
              value={dust.density.paletteId}
              options={PALETTE_IDS}
              title="Colour map of the density view"
              onChange={onPaletteChange}
            />
          )}
        </>
      }
    />
  );
}

/**
 * InterstellarDustTuningSectionContainer — the dust's DebugPanel knobs and their store boundary in
 * one file, as the Local Bubble's: the board is the shared `DebugTuningSection`, led by the view
 * select (the SettingsPanel's twin), with only the selected view's rows; the density view adds its
 * palette. The reddening law is core's (`settings.extinction`), since the star consumers read it;
 * this section is only its knobs.
 */
export default memo(InterstellarDustTuningSectionContainer);
