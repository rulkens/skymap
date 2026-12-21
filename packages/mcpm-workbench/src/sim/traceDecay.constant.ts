// The trace's per-step decay: the fork's commented-out flat 0.99 (cs_field_decay.hlsl), not
// its per-voxel dither, by user ruling 2026-12-10 (constants.wesl). One number for every
// voxel, so the harness applies it lazily through one scale (traceScale).
export const TRACE_DECAY = 0.99;
