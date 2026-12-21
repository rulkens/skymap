/**
 * Line capacity of the instance buffer. A clip-path snapshot draws two route segments per sample
 * pair (2*(n-1), hundreds each at the inspector's sampleCount) plus the 9-line scrub gizmo, so
 * this stays above that (8007 at the largest count); lines past it are dropped.
 */
export const DEBUG_LINE_MAX_LINES = 8192;
