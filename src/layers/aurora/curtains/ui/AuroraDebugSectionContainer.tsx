import { memo, type ReactElement } from 'react';
import DebugSection from '../../../../components/DebugPanel/DebugSection';
import DebugSegmentedRow from '../../../../components/DebugPanel/DebugSegmentedRow';
import DebugSelectRow from '../../../../components/DebugPanel/DebugSelectRow';
import DebugSlider from '../../../../components/DebugPanel/DebugSlider';
import debugStyles from '../../../../components/DebugPanel/debugSection.module.css';
import { useAppDispatch, useAppSelector } from '../../../../store/hooks';
import { BAND_FRAMES } from '../../band/data/auroraBand.constants';
import {
  BAND_BAKE_RANGES,
  BAND_FLUID_RANGES,
  BAND_WIDTH_RANGES,
} from '../../band/data/bandBakeParams.constants';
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
import { AURORA_DEBUG_VIEWS } from '../data/auroraDebugViews.constants';
import { SHEET_LIGHT_RANGES } from '../data/sheetLight.constants';
import styles from './AuroraDebugSectionContainer.module.css';

const HELP =
  'What the aurora pass draws. Outline: the forecast grid. Arcs: curtain lines as seeded (blue) ' +
  'and as the flow shaped them (yellow; red where unlit). Fluid: one stage of the band laid flat ' +
  'along the bottom, for tuning the bake. Footprint: curtains seen from above. Distance: km to ' +
  'the nearest line. Height profile: green and red light against altitude. Step count: march ' +
  'steps per pixel, dark few, bright many.';
const STAGE_HELP =
  'The Fluid view’s strip. Green: the dye, which is the curtains’ light. Colour: which way ' +
  'the fine fluid turns, orange clockwise, blue anticlockwise. Rings: the band flow’s ' +
  'vortices as seeded, at their core radius. Grey lines: curtains as seeded; pale lines: at ' +
  'this stage. Bar: 1000 km.';
const ZOOM_HELP =
  'Draws the strip this many times larger: it then shows that share of the band’s length, ' +
  'from where Strip from puts its left edge.';
const GROUPS = [
  { label: 'Band bake', fields: BAND_BAKE_RANGES },
  { label: 'Fine fluid', fields: [...BAND_FLUID_RANGES, ...BAND_WIDTH_RANGES] },
  { label: 'Sheet', fields: [] },
] as const;
const ZOOMS = [1, 2, 4].map((value) => ({ value, label: `${value}×` }));
const STAGE_SOURCES = [
  { value: 'picked', label: 'Picked' },
  { value: 'playing', label: 'Playing now' },
] as const;

function AuroraDebugSectionContainer(): ReactElement {
  const dispatch = useAppDispatch();
  const { debugView, band, sheet, previewStage, previewFollows, previewZoom, previewPan } =
    useAppSelector(selectAurora);
  // Undefined until the engine seeds the Layer's facts.
  const facts = useAppSelector((state) => selectEngineFacts(state).aurora);

  const status = facts?.bandBaking
    ? 'Baking the band…'
    : facts?.bandBakeMs == null
      ? 'No band yet: it bakes near Earth'
      : `Band baked in ${Math.round(facts.bandBakeMs)} ms`;

  return (
    <DebugSection title="Aurora">
      <DebugSelectRow
        label="View"
        value={debugView}
        options={AURORA_DEBUG_VIEWS}
        title={HELP}
        onChange={(view) => dispatch(setAuroraDebugView(view))}
      />
      <DebugSegmentedRow
        label="Fluid stage"
        value={previewFollows ? 'playing' : 'picked'}
        options={STAGE_SOURCES}
        info={STAGE_HELP}
        onChange={(source) => dispatch(setAuroraPreviewFollows(source === 'playing'))}
      />
      <DebugSlider
        label="Stage"
        value={previewStage}
        min={0}
        max={BAND_FRAMES - 1}
        step={1}
        readout={`${previewStage + 1}/${BAND_FRAMES}`}
        disabled={previewFollows}
        onChange={(stage) => dispatch(setAuroraPreviewStage(stage))}
      />
      <DebugSegmentedRow
        label="Strip zoom"
        value={previewZoom}
        options={ZOOMS}
        info={ZOOM_HELP}
        onChange={(zoom) => dispatch(setAuroraPreviewZoom(zoom))}
      />
      <DebugSlider
        label="Strip from"
        value={previewPan}
        min={0}
        max={1}
        step={0.01}
        readout={`${Math.round(previewPan * 100)}%`}
        disabled={previewZoom === 1}
        onChange={(pan) => dispatch(setAuroraPreviewPan(pan))}
      />
      {GROUPS.map(({ label, fields }) => (
        <div key={label} role="group" aria-label={label}>
          <strong>{label}</strong>
          {fields.map((field) => (
            <DebugSlider
              key={field.key}
              label={field.label}
              value={band[field.key]}
              min={field.min}
              max={field.max}
              step={field.step}
              readout={field.format(band[field.key])}
              info={field.title}
              onChange={(value) => dispatch(setAuroraBandParams({ [field.key]: value }))}
            />
          ))}
          {label === 'Sheet' &&
            SHEET_LIGHT_RANGES.map((field) => (
              <DebugSlider
                key={field.key}
                label={field.label}
                value={sheet[field.key]}
                min={field.min}
                max={field.max}
                step={field.step}
                readout={field.format(sheet[field.key])}
                info={field.title}
                onChange={(value) => dispatch(setAuroraSheetLight({ [field.key]: value }))}
              />
            ))}
        </div>
      ))}
      <div className={styles.footer}>
        <span className={styles.status} role="status">
          {status}
        </span>
        <button
          type="button"
          className={debugStyles.button}
          onClick={() => dispatch(resetAuroraTuning())}
        >
          Reset
        </button>
      </div>
    </DebugSection>
  );
}

/**
 * AuroraDebugSectionContainer — the aurora march's debug view picker, the band bake's knobs
 * (the band's flow, the fine fluid on it and its dye), the sheet's light, what the Fluid
 * view's strip shows, and their store boundary. A knob writes to the store
 * as it moves: each write re-bakes the band on the GPU, and the bake is quick enough to follow
 * a drag. The sheet's light is read by the march and bakes nothing.
 */
export default memo(AuroraDebugSectionContainer);
