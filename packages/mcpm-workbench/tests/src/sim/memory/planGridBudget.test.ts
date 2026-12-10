/**
 * planGridBudget — the preflight that refuses a configuration before a single
 * buffer is allocated. Every expected byte count is hand-computed from the
 * dimensions, independently of the source expression.
 */
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../../../../shared/src/@types/math/Vec3';
import type { GridBox } from '../../../../@types/grid/GridBox';
import type { SimLaneCounts } from '../../../../@types/sim/SimLaneCounts';
import { planGridBudget } from '../../../../src/sim/memory/planGridBudget';
import { estimateGridBudgetBytes } from '../../../../src/sim/memory/estimateGridBudgetBytes';

const boxOf = (dims: Vec3): GridBox => ({
  centerMpc: [0, 0, 0],
  sizeMpc: [dims[0], dims[1], dims[2]],
  dims,
  voxelSizeMpc: 1,
  rotation: [0, 0, 0, 1],
});

const lanesOf = (agentCount: number): SimLaneCounts => ({ agentCount, pointCount: 0 });

// Well past anything a real adapter reports, so nothing refuses for size alone.
const GENEROUS = { maxBufferSize: 2 ** 40, maxStorageBufferBindingSize: 2 ** 40 };

describe('planGridBudget', () => {
  it('budgets a 712x1200x728 f16 grid at 1.24 GB per grid buffer', () => {
    // 712 * 1200 * 728 = 622_003_200 voxels, 2 bytes each under f16.
    const budget = planGridBudget(boxOf([712, 1200, 728]), lanesOf(1_000_000), 'f16', GENEROUS);
    expect(budget.perBufferBytes.depositA).toBe(1_244_006_400);
    expect(budget.perBufferBytes.depositB).toBe(1_244_006_400);
    expect(budget.perBufferBytes.trace).toBe(1_244_006_400);
    expect(budget.refusal).toBeNull();
  });

  it('refuses by naming the first buffer that exceeds maxBufferSize', () => {
    const budget = planGridBudget(boxOf([712, 1200, 728]), lanesOf(1_000_000), 'f16', {
      maxBufferSize: 1_000_000_000,
      maxStorageBufferBindingSize: 2_000_000_000,
    });
    expect(budget.refusal?.buffer).toBe('depositA');
    expect(budget.refusal?.limitBytes).toBe(1_000_000_000);
    expect(budget.refusal?.requestedBytes).toBe(1_244_006_400);
  });

  it('names the first agent lane when only an agent lane overflows', () => {
    // A 64-cube f16 grid is 524_288 bytes; one lane of 8e6 agents is 32 MB, so
    // the lane is the only offender — and it is sized per LANE, not per SoA set.
    const budget = planGridBudget(boxOf([64, 64, 64]), lanesOf(8_000_000), 'f16', {
      maxBufferSize: 33_554_432,
      maxStorageBufferBindingSize: 16_777_216,
    });
    expect(budget.refusal?.buffer).toBe('agentX');
    expect(budget.refusal?.requestedBytes).toBe(32_000_000);
    // The binding limit is the tighter of the two and is the one reported.
    expect(budget.refusal?.limitBytes).toBe(16_777_216);
  });

  it('reports the largest long-axis resolution that would fit', () => {
    // 512^3 f32 = 536_870_912 bytes against a 256 MiB limit. At a fixed aspect
    // ratio the voxel count scales with the cube of the long axis, so the
    // largest multiple-of-8 axis that fits is 400 (400^3 * 4 = 256_000_000).
    const budget = planGridBudget(boxOf([512, 512, 512]), lanesOf(0), 'f32', {
      maxBufferSize: 268_435_456,
      maxStorageBufferBindingSize: 268_435_456,
    });
    expect(budget.refusal?.maxLongAxis).toBe(400);
  });
});

// Stats' live memory readout (estimateBoxGpuBytes) reuses this function directly (rather than
// re-deriving the formula) so it can't silently drop the agent-lane term the
// way an earlier version did.
describe('estimateGridBudgetBytes', () => {
  it('sums the grid term and the agent term, hand-computed', () => {
    // dims 8x8x8 = 512 voxels; f32 grid = 512*4 = 2048 bytes/grid, three
    // grids = 6144. 6 agent lanes + the sort's two x 100 agents x 4 bytes/entry = 3200; densities
    // follow the 0 points. Sort bricks of 32x4x4: 1 x 2 x 2 = 4 buckets x 4 bytes = 16.
    expect(estimateGridBudgetBytes([8, 8, 8], lanesOf(100), 'f32')).toBe(6144 + 3200 + 16);
  });

  it('the agent term dominates at high agent count on a coarse grid', () => {
    // A coarse 56^3 grid (reachable at the panel's own 4 Mpc max voxel size
    // on the default 200 Mpc box) next to the agent slider's 10M max: the
    // agent-lane term outweighs the grid term by two orders of magnitude.
    const gridOnly = estimateGridBudgetBytes([56, 56, 56], lanesOf(0), 'f32');
    const withMaxAgents = estimateGridBudgetBytes([56, 56, 56], lanesOf(10_000_000), 'f32');
    // Six agent lanes plus the sort's sortDest and laneScratch, all sized per row.
    expect(withMaxAgents - gridOnly).toBe(8 * 10_000_000 * 4);
    expect(withMaxAgents).toBeGreaterThan(gridOnly * 100);
  });
});
