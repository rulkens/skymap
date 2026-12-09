import type { RenderSettings } from '../@types/engine/RenderSettings';
import type { FieldPerfTier } from '../@types/perf/FieldPerfTier';

/** A target this coarse has next to no pixels to fill, so the frame's drop is what the tier costs. */
const KNOCKOUT_DIVISOR = 64;

/** Per tier, the render patch that knocks its target out. Key order is the report's column order. */
export const FIELD_PERF_KNOCKOUTS: Readonly<Record<FieldPerfTier, Partial<RenderSettings>>> = {
  field: { fieldDivisor: KNOCKOUT_DIVISOR },
  young: { youngDivisor: KNOCKOUT_DIVISOR },
  dustMap: { dustDivisor: KNOCKOUT_DIVISOR },
  dig: { digDivisor: KNOCKOUT_DIVISOR },
  shells: { shellsDivisor: KNOCKOUT_DIVISOR },
};
