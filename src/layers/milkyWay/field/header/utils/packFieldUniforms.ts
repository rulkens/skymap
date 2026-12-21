/**
 * Byte-layout contract for the `comps` storage array (comments.md budget exception): matches
 * `records.wesl`'s `FieldComponentRec`. It is a storage array so background extras can outgrow a
 * uniform's 64 KiB ceiling; the header is `fieldHeaderValues`, placed from the shader's own struct.
 */

import type { GalaxyFieldComponent } from '../../mixture/@types/GalaxyFieldComponent';

/** Floats per `comps` entry: four vec4 (`records.wesl`'s `FieldComponentRec`). */
export const FIELD_COMPONENT_FLOATS = 16;

/**
 * packFieldComponents — one flat list of components (the central galaxy's
 * emission, every extra's already in world space, then the central galaxy's
 * dust last) into the storage buffer's bytes. No tail to zero: bytes past
 * `mixture.length` are never read, even when the grown-never-shrunk GPUBuffer
 * is larger.
 *
 * The byte order below is a MIRROR, not the authority: `records.wesl`'s
 * `FieldComponentRec` is the layout SSoT, checked against this function by
 * `records.parity.test.ts`.
 */
export function packFieldComponents(
  mixture: readonly GalaxyFieldComponent[],
  dst?: Float32Array,
): Float32Array {
  const out = dst ?? new Float32Array(FIELD_COMPONENT_FLOATS * mixture.length);
  for (let i = 0; i < mixture.length; i++) {
    const c = mixture[i]!;
    const base = FIELD_COMPONENT_FLOATS * i;
    out[base] = c.invCovDiagonal[0];
    out[base + 1] = c.invCovDiagonal[1];
    out[base + 2] = c.invCovDiagonal[2];
    out[base + 3] = c.amplitude;
    out[base + 4] = c.invCovOffDiagonal[0];
    out[base + 5] = c.invCovOffDiagonal[1];
    out[base + 6] = c.invCovOffDiagonal[2];
    out[base + 7] = c.boundRadius;
    out[base + 8] = c.color[0];
    out[base + 9] = c.color[1];
    out[base + 10] = c.color[2];
    out[base + 11] = c.textureWeight ?? 0;
    out[base + 12] = c.center[0];
    out[base + 13] = c.center[1];
    out[base + 14] = c.center[2];
    out[base + 15] = c.starsWeight ?? 0;
  }
  return out;
}
