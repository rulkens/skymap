import { describe, expect, it } from 'vitest';
import { computeLimitShortfall } from '../../../src/sim/computeLimitShortfall';

const needs = { maxStorageBuffersPerShaderStage: 9, maxComputeInvocationsPerWorkgroup: 1000 };

describe('computeLimitShortfall', () => {
  it('is null when every limit meets its need, equality included', () => {
    expect(
      computeLimitShortfall(
        { maxStorageBuffersPerShaderStage: 9, maxComputeInvocationsPerWorkgroup: 1024 },
        needs,
      ),
    ).toBeNull();
  });

  it('names the short limit, the need and what the device has', () => {
    expect(
      computeLimitShortfall(
        { maxStorageBuffersPerShaderStage: 8, maxComputeInvocationsPerWorkgroup: 1024 },
        needs,
      ),
    ).toEqual({ limit: 'maxStorageBuffersPerShaderStage', needed: 9, available: 8 });
    expect(
      computeLimitShortfall(
        { maxStorageBuffersPerShaderStage: 10, maxComputeInvocationsPerWorkgroup: 256 },
        needs,
      ),
    ).toEqual({ limit: 'maxComputeInvocationsPerWorkgroup', needed: 1000, available: 256 });
  });
});
