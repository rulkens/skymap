// The frozen grid is stored f16; below its half-ULP at 1 (2^-11) a further step changes nothing it can hold.
export const WARMUP_TOLERANCE = 2 ** -11;
