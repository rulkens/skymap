// The dust rows' downsample: the glow row's, the extinction row's default (`extinctionScale`), and
// the detail region's gate, which needs a target's pxPerRad and cannot read a setting. 3, not 2:
// the march measured 2.36 ms at 2 and 1.44 ms at 3 (medium, 1080p), against a 1.5 ms budget; stars
// read one texel each, so the cost is only blockier dimming at cloud edges.
export const DUST_TARGET_SCALE = 3;
