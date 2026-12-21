/** Sun-zenith cosine change that still reuses the sky-view LUT. A dragged camera moves the
 *  cosine ~1e-4 per frame, so the gate sits above that or dragging re-bakes every frame;
 *  1e-3 (~0.06° of sun at the horizon) leaves a table at most ~3/255 off (Mars sunset glow). */
export const SKY_VIEW_SUN_ZENITH_EPSILON = 1e-3;
