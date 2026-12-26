// Stride must be a power of 2 in [16..512].  The user drags a continuous
// slider; we snap the raw value to the nearest legal stride.  This avoids
// presenting a stepped slider (which would be hard to hit on touch) while
// still enforcing the StarNet tile-size constraint.
export const SNAP_STRIDES = [16, 32, 64, 128, 256, 512] as const;
