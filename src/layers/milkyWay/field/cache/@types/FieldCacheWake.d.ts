/**
 * What the direction cache needs of the frame loop after this frame. `none`:
 * it is off, declined or serving. `restarted`: the wanted key is new this
 * frame (the eye moved), so one more frame starts the settle count.
 * `converging`: the key has held and the cubes are settling or building, so
 * the served picture is still to come.
 */
export type FieldCacheWake = 'none' | 'restarted' | 'converging';
