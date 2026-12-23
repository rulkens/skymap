import type { GalaxyArmCurve } from '../../../../src/@types/galaxy/GalaxyArmCurve';
import type { TraceSubjectTrace } from './TraceSubjectTrace';
import type { GalaxyOutline } from '../../../../src/@types/galaxy/GalaxyOutline';
import type { TraceMark } from '../../../@types/galaxyStructure/TraceMark';
import type { TraceDoc } from './TraceDoc';
import type { TraceSelection } from './TraceSelection';
import type { TraceViewSettings } from './TraceViewSettings';

/** What the trace view's keys read and do. */
export type TraceSession = {
  readonly doc: TraceDoc;
  /** The curves keys act on: the corrected ones, or the traced while none is corrected. */
  readonly curves: readonly GalaxyArmCurve[];
  readonly traceCurves: readonly GalaxyArmCurve[];
  /** The bulge and bar on screen. */
  readonly centre: readonly GalaxyOutline[];
  /** The tracer's own output, for what the owner removed or restores. */
  readonly traced: TraceSubjectTrace | null;
  readonly selection: TraceSelection;
  /** Everything drawn over the picture is off, and nothing can be edited. */
  readonly hidden: boolean;
  /** False where there is no drawing to hide, and Tab moves focus as usual. */
  readonly canHide: boolean;
  readonly toggleHidden: () => void;
  readonly view: TraceViewSettings;
  readonly cursor: () => TraceMark | null;
  readonly edit: (edit: (doc: TraceDoc) => TraceDoc) => void;
  readonly undo: () => void;
  readonly redo: () => void;
  readonly select: (patch: Partial<TraceSelection>) => void;
  readonly setView: (patch: Partial<TraceViewSettings>) => void;
  readonly step: (galaxies: number) => void;
  readonly resetZoom: () => void;
  /** Opens or closes the disc drawing, where the recipe has no disk. */
  readonly toggleDiscEditor: () => void;
};
