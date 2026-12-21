import { bindGroup } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import type { DispatchFn } from '../../../../../../@types/rendering/DispatchFn';
import { writeInstances } from '../../../../../../utils/gpu/writeInstances';
import { writeUniformBuffer } from '../../../../../../utils/gpu/writeUniformBuffer';
import { ISM_MAP_CDF_ARM_ENVELOPE_ENTRY } from '../../data/ismMapCdfArmEnvelopeEntry.constants';
import type { CdfScanDispatchInput } from '../../@types/CdfScanDispatchInput';
import type { PlacementDef } from '../../@types/PlacementDef';
import { placementScan } from '../../resident/utils/placementScan';
import { APPLY_LAYOUT } from '../layouts/applyLayout';
import { FOLD_LAYOUT } from '../layouts/foldLayout';
import { RING_SCAN_LAYOUT } from '../layouts/ringScanLayout';
import { ISM_MAP_CDF_UNIFORMS } from '../uniforms/ismMapCdfUniforms';

/**
 * The CDF prefix sum over the map for one tier: ring scan, fold of the ring totals, then the
 * apply that turns them into a running mass. Three dispatches in the one pass, a storage write
 * ordered against the next read.
 */
export const dispatchCdfScan: DispatchFn<PlacementDef, [input: CdfScanDispatchInput]> = (
  pass,
  placement,
  { key, ismMapTexture, grid, weights, ringMeansBuffer },
) => {
  const { device, pipelines } = placement;
  const scan = placementScan(placement, key);
  const armBiased = weights.kind === 'armBiased';
  const { gas, stars, activity, dust } = weights.channelWeights;
  writeUniformBuffer(device, scan.params, ISM_MAP_CDF_UNIFORMS, {
    channelWeights: [gas, stars, activity, dust],
    rMin: grid.rMin,
    rMax: grid.rMax,
    rings: grid.rings,
    az: grid.az,
    armBias: armBiased ? weights.armBias : 0,
    armCount: armBiased ? weights.armCount : 0,
    cap: armBiased ? 0 : (weights.ringCap ?? 0),
  });
  if (armBiased) {
    const count = grid.rings * weights.armCount;
    if (weights.envelope.weight.length !== count) {
      throw new Error(
        `dispatchCdfScan: armBiased envelope length ${weights.envelope.weight.length} !== rings*armCount ${count}`,
      );
    }
    const entries = new Float32Array((count * ISM_MAP_CDF_ARM_ENVELOPE_ENTRY.size) >> 2);
    writeInstances(ISM_MAP_CDF_ARM_ENVELOPE_ENTRY, entries, weights.envelope, count);
    device.queue.writeBuffer(scan.armEnvelope, 0, entries);
  }
  const params = { buffer: scan.params };
  const ringTotals = { buffer: scan.ringTotals };

  pass.setPipeline(pipelines.ringScan);
  pass.setBindGroup(
    0,
    bindGroup(device, RING_SCAN_LAYOUT, {
      ismMapTex: ismMapTexture,
      params,
      armEnvelopeBuf: armBiased ? scan.armEnvelope : scan.dummyArmEnvelope,
      prefixBuf: scan.prefix,
      ringTotalsBuf: ringTotals,
      ringMeansBuf: ringMeansBuffer,
    }),
  );
  pass.dispatchWorkgroups(1, grid.rings, 1);

  pass.setPipeline(pipelines.fold);
  pass.setBindGroup(0, bindGroup(device, FOLD_LAYOUT, { params, ringTotalsBuf: ringTotals }));
  pass.dispatchWorkgroups(1, 1, 1);

  pass.setPipeline(pipelines.apply);
  pass.setBindGroup(
    0,
    bindGroup(device, APPLY_LAYOUT, {
      params,
      prefixBuf: scan.prefix,
      ringTotalsBuf: ringTotals,
    }),
  );
  pass.dispatchWorkgroups(Math.ceil(grid.az / 16), Math.ceil(grid.rings / 16), 1);
};
