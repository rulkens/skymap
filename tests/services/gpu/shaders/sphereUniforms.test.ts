/**
 * Sphere-family uniform byte-layout guards (the `testing.md` keep-rule for uniform layouts): a WGSL
 * struct and the CPU code that fills it must agree byte-for-byte, or the frame is wrong or, on iOS,
 * silently dropped. `LitBodyUniforms` (`shaders/lib/sphere.wesl`) ↔ `packLitBodyUniforms`;
 * Distinct, non-round values go into every slot and are read back at the struct's
 * offsets, so a reordered field or lost write fails. `TexturedBodyUniforms` has its own guard in
 * `tests/layers/body/spheres/render/packTexturedBodyUniforms.test.ts`.
 */

import { describe, it, expect } from 'vitest';
import {
  packLitBodyUniforms,
  LIT_BODY_UNIFORM_FLOATS,
} from '../../../../src/layers/body/spheres/render/packLitBodyUniforms';
import type { Vec3 } from '../../../../packages/shared/src/@types/math/Vec3';

// A recognisable MVP: 1..16 so any transposition or off-by-one placement of a
// later field into the matrix block shows up as a wrong value.
const MVP = new Float32Array(16);
for (let i = 0; i < 16; i++) MVP[i] = i + 1;

// Distinct, non-unit sun direction so a mis-mapped component perturbs a byte
// the check would catch (not a normalised vector — the packer does not
// renormalise, and using 0.5/0.25/0.75 makes each lane unique).
const SUN_DIR: Vec3 = [0.5, 0.25, 0.75];

describe('LitBodyUniforms byte offsets', () => {
  it('packs mvp + sunDirLocal@64 into an 80-byte / 20-f32 record, tail @76 zeroed', () => {
    const rec = packLitBodyUniforms(MVP, SUN_DIR);
    expect(rec.length).toBe(LIT_BODY_UNIFORM_FLOATS);
    expect(rec.length).toBe(20); // 80 bytes
    expect(rec.byteLength).toBe(80);

    for (let i = 0; i < 16; i++) expect(rec[i]).toBe(MVP[i]);

    expect(rec[16]).toBe(SUN_DIR[0]); // byte 64
    expect(rec[17]).toBe(SUN_DIR[1]); // byte 68
    expect(rec[18]).toBe(SUN_DIR[2]); // byte 72

    // byte 76 (float index 19) is the vec3's trailing pad — zeroed. Ambient is
    // NOT carried on the uniform; it lives in bodyLighting.wesl's AMBIENT const.
    expect(rec[19]).toBe(0); // byte 76 — _pad
  });
});
