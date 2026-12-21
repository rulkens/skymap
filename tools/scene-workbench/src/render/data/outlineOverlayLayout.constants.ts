export const VERTICES_PER_HANDLE = 6; // outlineOverlay/vertex.wesl's two-triangle quad
/** CSS px, the unit `attachOutlineCornerControls`' hit radius is in. */
export const HANDLE_CSS_PX = 8;
/** One record per field of `OUTLINE_EDGE_VERTEX_LAYOUT`: an edge end's position. */
export const OUTLINE_EDGE_COLUMNS = { positionM: { floats: 3 } } as const;
/** One record per field of `OUTLINE_HANDLE_VERTEX_LAYOUT`: a corner's position, then its width in device px. */
export const OUTLINE_CORNER_COLUMNS = { cornerM: { floats: 3 }, handlePx: { floats: 1 } } as const;
