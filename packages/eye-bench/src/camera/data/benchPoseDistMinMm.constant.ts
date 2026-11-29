/** How near a body pose may come to its orbit target, mm: under every site's closest range (the
 * ganglion cell's 20 nm), so the body arm holds any turntable pose unclamped and a flight out of
 * one starts where the camera is. The wheel stops sooner, at `BENCH_DIST_MIN_MM`. */
export const BENCH_POSE_DIST_MIN_MM = 1e-5;
