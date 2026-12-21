/**
 * Per-view slots of a slotted uniform buffer: a sweep draws once per face plus once for the real
 * view, all before one `submit()`, and a recorded draw reads its buffer only at submit time, so
 * each view writes its own slot. Slot 0 is the main view; slots 1…18 are claimed by an
 * `APP_CUBEMAP_CAPTURE_REGISTRY` row's six faces (`viewSlotBase … +5`, that table's test pins
 * the ranges); slots 19…23 (`DOME_PARAMS.viewSlotBase … +4`) are the dome's five faces.
 */
export const VIEW_SLOT_COUNT = 24;
