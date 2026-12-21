import { memo, useCallback, useMemo } from 'react';
import DebugSelectRow from '../../../../components/DebugPanel/DebugSelectRow';
import DebugTuningSection from '../../../../components/DebugPanel/DebugTuningSection';
import { useAppDispatch, useAppSelector } from '../../../../store/hooks';
import { selectInterstellarDust } from '../../state/interstellarDust/selectors';
import { writeInterstellarDust } from '../../state/interstellarDust/slice';
import { DUST_SELECT_ROWS } from './dustSelectRows.constants';
import { DUST_TUNING_FIELDS } from './dustTuningFields.constants';
import { DUST_VIEW_OPTIONS } from '../data/dustViewOptions.constants';
import { DUST_VIEW_LABELS } from '../data/dustViewLabels.constants';
import type { InterstellarDustView } from '../../@types/InterstellarDustView';

function InterstellarDustTuningSectionContainer(): React.ReactElement {
  const dispatch = useAppDispatch();
  const dust = useAppSelector(selectInterstellarDust);
  const extinction = useAppSelector((state) => state.settings.extinction);

  const sliders = DUST_TUNING_FIELDS[dust.view];
  const state = useMemo(() => ({ dust, extinction }), [dust, extinction]);
  const values = useMemo(
    () => Object.fromEntries(sliders.map((row) => [row.key, row.read(state)])),
    [sliders, state],
  );

  const onViewChange = useCallback(
    (view: InterstellarDustView) => dispatch(writeInterstellarDust({ view })),
    [dispatch],
  );

  const onSliderChange = useCallback(
    (key: string, value: number) => dispatch(sliders.find((row) => row.key === key)!.write(value)),
    [dispatch, sliders],
  );

  return (
    <DebugTuningSection
      title="Interstellar dust (tuning)"
      fields={sliders}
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
          {DUST_SELECT_ROWS[dust.view].map((row) => (
            <DebugSelectRow
              key={row.label}
              label={row.label}
              value={row.read(state)}
              options={row.options}
              labels={row.labels}
              title={row.title}
              onChange={(value) => dispatch(row.write(value))}
            />
          ))}
        </>
      }
    />
  );
}

/**
 * InterstellarDustTuningSectionContainer — the dust's DebugPanel knobs and their store boundary in
 * one file, as the Local Bubble's: the shared `DebugTuningSection`, led by the view select (the
 * SettingsPanel's twin, fixed because it picks the rows). The rows are data: each slider and select
 * carries its own `read` and `write`, so this file knows no key. The reddening law is core's
 * (`settings.extinction`), since the star consumers read it; this section is only its knobs.
 */
export default memo(InterstellarDustTuningSectionContainer);
