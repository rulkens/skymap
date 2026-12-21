/** 128x64. Only the proxy's far wall rasterises, so its silhouette IS the limb, and a
 *  coarse UV sphere polygonises it inward by ~cos(pi/SEGMENTS). Sized off the THINNEST
 *  atmosphere band (Earth's, ~1.4% of the radius): 48x24 eats ~15% of it and scallops
 *  the edge; 128x64 eats ~2%. Coarseness is invisible in the interior, not at the edge. */
export const ATMOSPHERE_MESH_SEGMENTS = 128;
export const ATMOSPHERE_MESH_RINGS = 64;
