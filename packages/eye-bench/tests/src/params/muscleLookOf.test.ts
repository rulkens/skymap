/**
 * The Muscle sliders reach the muscle pipeline as WGSL overrides. A name the linked shader lacks
 * (renamed, or dropped by the linker because nothing reads it) fails the rebuild with "constant
 * not found", and a default that misses the shader's makes untouched sliders change the look.
 */
import { expect, it } from 'vitest';
import muscleFragmentCode from '../../../../../src/services/gpu/shaders/eye/muscleFragment.wesl?static';
import { defaultParamValues } from '../../../src/params/utils/defaultParamValues';
import { muscleLookOf } from '../../../src/params/utils/muscleLookOf';

const shaderDefaults = Object.fromEntries(
  [...muscleFragmentCode.matchAll(/override (\w+): f32 = ([-0-9.]+);/g)].map((match) => [
    match[1]!,
    Math.fround(Number(match[2])),
  ]),
);

it('sets, at its defaults, every override of the linked muscle shader to the shader’s own value', () => {
  const look = muscleLookOf(defaultParamValues());
  const asF32 = Object.fromEntries(
    Object.entries(look).map(([name, value]) => [name, Math.fround(value)]),
  );
  expect(asF32).toEqual(shaderDefaults);
});
