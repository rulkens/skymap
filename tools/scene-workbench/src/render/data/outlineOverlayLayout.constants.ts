/** Corners one ring holds: far above what a person clicks out, and `drawOutlineOverlay` stops here without an error. */
export const MAX_OUTLINE_CORNERS = 1024;
export const VERTICES_PER_HANDLE = 6; // outlineOverlay/vertex.wesl's two-triangle quad
/** CSS px, the unit `attachOutlineCornerControls`' hit radius is in. */
export const HANDLE_CSS_PX = 8;
