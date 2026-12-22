import type { ReactElement } from 'react';
import DebugSection from '../../../../components/DebugPanel/DebugSection';
import DebugSegmentedRow from '../../../../components/DebugPanel/DebugSegmentedRow';
import DebugSelectRow from '../../../../components/DebugPanel/DebugSelectRow';
import DebugSlider from '../../../../components/DebugPanel/DebugSlider';
import debugStyles from '../../../../components/DebugPanel/debugSection.module.css';
import type { AuroraDebugView } from '../../@types/AuroraDebugView';
import type { AuroraFacts } from '../../@types/AuroraFacts';
import type { AuroraSettings } from '../../@types/AuroraSettings';
import type { BandBakeParams } from '../../band/@types/BandBakeParams';
import { BAND_FRAMES } from '../../band/data/auroraBand.constants';
import {
  BAND_BAKE_RANGES,
  BAND_FLUID_RANGES,
  BAND_WIDTH_RANGES,
} from '../../band/data/bandBakeParams.constants';
import type { SheetLight } from '../@types/SheetLight';
import { AURORA_DEBUG_VIEWS } from '../data/auroraDebugViews.constants';
import { SHEET_LIGHT_RANGES } from '../data/sheetLight.constants';
import AuroraSliderGroup from './AuroraSliderGroup';
import styles from './AuroraDebugSection.module.css';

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
const FLUID_FIELDS = [...BAND_FLUID_RANGES, ...BAND_WIDTH_RANGES];
const ZOOMS = [1, 2, 4].map((value) => ({ value, label: `${value}×` }));
const STAGE_SOURCES = [
  { value: 'picked', label: 'Picked' },
  { value: 'playing', label: 'Playing now' },
] as const;

export type AuroraDebugSectionProps = {
  readonly settings: AuroraSettings;
  /** Undefined until the engine seeds the Layer's facts. */
  readonly facts: AuroraFacts | undefined;
  readonly onDebugViewChange: (view: AuroraDebugView) => void;
  readonly onPreviewFollowsChange: (follows: boolean) => void;
  readonly onPreviewStageChange: (stage: number) => void;
  readonly onPreviewZoomChange: (zoom: number) => void;
  readonly onPreviewPanChange: (pan: number) => void;
  readonly onBandChange: (params: Partial<BandBakeParams>) => void;
  readonly onSheetChange: (light: Partial<SheetLight>) => void;
  readonly onReset: () => void;
};

/**
 * The aurora march's debug view, what the Fluid view's strip shows (its rows act only in that
 * view), the band bake's knobs, the sheet's light and the bake's status.
 */
function AuroraDebugSection({
  settings,
  facts,
  onDebugViewChange,
  onPreviewFollowsChange,
  onPreviewStageChange,
  onPreviewZoomChange,
  onPreviewPanChange,
  onBandChange,
  onSheetChange,
  onReset,
}: AuroraDebugSectionProps): ReactElement {
  const { debugView, band, sheet, previewStage, previewFollows, previewZoom, previewPan } =
    settings;
  const stripShown = debugView === 'fluid';
  const status = facts?.bandBaking
    ? 'Baking the band…'
    : facts?.bandBakeMs == null
      ? 'No band yet: it bakes near Earth'
      : `Band baked in ${Math.round(facts.bandBakeMs)} ms`;
  const setBand = (key: keyof BandBakeParams, value: number): void =>
    onBandChange({ [key]: value });

  return (
    <DebugSection title="Aurora">
      <DebugSelectRow
        label="View"
        value={debugView}
        options={AURORA_DEBUG_VIEWS}
        info={HELP}
        onChange={onDebugViewChange}
      />
      <DebugSegmentedRow
        label="Fluid stage"
        value={previewFollows ? 'playing' : 'picked'}
        options={STAGE_SOURCES}
        info={STAGE_HELP}
        disabled={!stripShown}
        onChange={(source) => onPreviewFollowsChange(source === 'playing')}
      />
      <DebugSlider
        label="Stage"
        value={previewStage}
        min={0}
        max={BAND_FRAMES - 1}
        step={1}
        readout={`${previewStage + 1}/${BAND_FRAMES}`}
        disabled={!stripShown || previewFollows}
        onChange={onPreviewStageChange}
      />
      <DebugSegmentedRow
        label="Strip zoom"
        value={previewZoom}
        options={ZOOMS}
        info={ZOOM_HELP}
        disabled={!stripShown}
        onChange={onPreviewZoomChange}
      />
      <DebugSlider
        label="Strip from"
        value={previewPan}
        min={0}
        max={1}
        step={0.01}
        readout={`${Math.round(previewPan * 100)}%`}
        disabled={!stripShown || previewZoom === 1}
        onChange={onPreviewPanChange}
      />
      <AuroraSliderGroup
        label="Band bake"
        fields={BAND_BAKE_RANGES}
        values={band}
        onChange={setBand}
      />
      <AuroraSliderGroup
        label="Fine fluid"
        fields={FLUID_FIELDS}
        values={band}
        onChange={setBand}
      />
      <AuroraSliderGroup
        label="Sheet"
        fields={SHEET_LIGHT_RANGES}
        values={sheet}
        onChange={(key, value) => onSheetChange({ [key]: value })}
      />
      <div className={styles.footer}>
        <span className={styles.status} role="status">
          {status}
        </span>
        <button type="button" className={debugStyles.button} onClick={onReset}>
          Reset bake and sheet
        </button>
      </div>
    </DebugSection>
  );
}

export default AuroraDebugSection;
