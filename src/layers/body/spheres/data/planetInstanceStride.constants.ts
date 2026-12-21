import { PLANET_INSTANCE_FLOATS } from './planetInstanceFloats.constants';

/** Per-instance byte stride; a mismatch with the vertex layout validate-errors or silently reads garbage. */
export const PLANET_INSTANCE_STRIDE = PLANET_INSTANCE_FLOATS * 4; // 112 bytes
