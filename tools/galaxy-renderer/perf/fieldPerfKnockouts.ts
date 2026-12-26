import type { RenderSettings } from '../@types/engine/RenderSettings';
import type { FieldPerfKnockout } from '../@types/perf/FieldPerfKnockout';

/** A target this coarse has next to no pixels to fill, so the frame's drop is what the tier costs. */
const KNOCKOUT_DIVISOR = 64;

/** Per knock-out, the render patch that removes its cost. Key order is the report's column order. */
export const FIELD_PERF_KNOCKOUTS: Readonly<Record<FieldPerfKnockout, Partial<RenderSettings>>> = {
  field: { fieldDivisor: KNOCKOUT_DIVISOR },
  young: { youngDivisor: KNOCKOUT_DIVISOR },
  dustMap: { dustDivisor: KNOCKOUT_DIVISOR },
  dig: { digDivisor: KNOCKOUT_DIVISOR },
  shells: { shellsDivisor: KNOCKOUT_DIVISOR },
  // Not a tier: the young target keeps its divisor, only its grain term drops to 1.
  grain: { starGrainFeatureScaleNear: 0, starGrainFeatureScaleFar: 0 },
};
