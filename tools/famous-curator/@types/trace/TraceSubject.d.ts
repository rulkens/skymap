import type { GalaxyAnnotation } from '../../../@types/galaxyStructure/GalaxyAnnotation';
import type { TraceSubjectTrace } from './TraceSubjectTrace';
import type { DiscGeometry } from './DiscGeometry';
import type { TraceSubjectEntry } from './TraceSubjectEntry';

/** Everything the server knows about one galaxy of the trace view. */
export type TraceSubject = TraceSubjectEntry & {
  readonly photo: {
    readonly url: string;
    /** The width `disc` is in pixels of, when the served image may differ from it. */
    readonly authoredWidth?: number;
    /** Null where the recipe has no disk: the owner draws one here. */
    readonly disc: DiscGeometry | null;
    /** The seed's b/a, which a drawn disc starts from. */
    readonly catalogAxisRatio?: number;
  };
  readonly dust: {
    readonly id: string;
    readonly az: number;
    readonly rings: number;
    readonly rMin: number;
    readonly rMax: number;
  } | null;
  readonly trace: TraceSubjectTrace | null;
  readonly annotation: GalaxyAnnotation | null;
  /** Of the file `annotation` was read from. */
  readonly annotationHash: string;
  readonly annotationError?: string;
};
