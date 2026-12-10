/**
 * The fork dispatches propagate as `run_compute(10, 10, grid_z)` with
 * `grid_z = ((active_agents + data_count) / 100) / THREAD_GROUP_SIZE`
 * (main.cpp:205, :1121, :1122) — both divisions are C integer division, so
 * the covered invocation count truncates to whole multiples of 100,000,
 * dropping a tail of up to 99,999 items. Kept ON for fidelity; OFF covers
 * every item with a ceil over the same (10, 10, z) shape. Either way the
 * dispatch is fork-exact in SHAPE: propagate.wesl:60-61's `groupIdx`
 * linearises `groupId.x + groupId.y*nGroups.x + groupId.z*nGroups.x*nGroups.y`,
 * a bijection under any dispatch shape, and the kernel's idx guard makes any
 * size safe.
 */
export const QUIRK_DISPATCH_TRUNCATION = true;
