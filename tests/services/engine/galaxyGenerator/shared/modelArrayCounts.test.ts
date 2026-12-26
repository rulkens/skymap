import { describe, expect, it } from 'vitest';
import { generationArrayCount } from '../../../../../src/services/engine/galaxyGenerator/shared/generationArrayCount';
import { MODEL_ARRAY_COUNTS } from '../../../../../src/services/engine/galaxyGenerator/shared/modelArrayCounts';

describe('MODEL_ARRAY_COUNTS', () => {
  it('matches the GenUniforms array sizes the shader declares', () => {
    expect(MODEL_ARRAY_COUNTS.arms).toBe(generationArrayCount('armTable') / 4);
    expect(MODEL_ARRAY_COUNTS.clumps).toBe(generationArrayCount('clumpCenters'));
    expect(MODEL_ARRAY_COUNTS.clouds).toBe(generationArrayCount('cloudCenters'));
  });
});
