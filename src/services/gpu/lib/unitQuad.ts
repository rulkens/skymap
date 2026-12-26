/**
 * unitQuad — the shared unit-quad corners (triangle-strip order) every instanced-quad pass expands
 * one instance from. Not `milkyWayCloudRenderer`'s `CORNER_QUAD`: that is a six-vertex NDC
 * triangle-list. The slot-0 layout is generated per pipeline from its shader's corner input
 * (`vertexLayoutOf`), so only the data lives here. Data consts and indices share this file because
 * `lib/` groups one geometry's constants together.
 */

/**
 * Four (x,y) corners of the unit quad in triangle-strip order:
 *   (0,0), (1,0), (0,1), (1,1)
 * Broadcast across all instances via `stepMode: 'vertex'`; each consumer's
 * vertex stage expands a corner into a screen-space position relative to its
 * per-instance data (glyph pen box, line endpoints, filament segment, ...).
 * 32 bytes total (4 × 2 × f32) — read `.byteLength` at the call site to size
 * the buffer.
 */
export const UNIT_QUAD_STRIP_CORNERS = new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]);

/** The two triangles that walk `UNIT_QUAD_STRIP_CORNERS` as an indexed quad (filaments, constellations). */
export const UNIT_QUAD_INDICES = new Uint16Array([0, 1, 2, 1, 3, 2]);
