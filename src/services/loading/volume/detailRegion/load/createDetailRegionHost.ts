/**
 * createDetailRegionHost — at most one detail region per pyramid field (spec §6.4, §6.6). A field
 * that leaves `wanted` or changes K (medium ↔ large) is torn down; small ↔ medium keeps its region,
 * since only the base's gain changes there and the shader applies it, not the region's texels.
 */
import type { DetailRegionFrame } from '../../../../../@types/loading/volume/detailRegion/DetailRegionFrame';
import type { DetailRegionHost } from '../../../../../@types/loading/volume/detailRegion/DetailRegionHost';
import type { DetailRegionHostDeps } from '../../../../../@types/loading/volume/detailRegion/DetailRegionHostDeps';
import type { HostedDetailRegion } from '../../../../../@types/loading/volume/detailRegion/HostedDetailRegion';
import { createDetailRegion } from './createDetailRegion';

export function createDetailRegionHost<Id extends string>(
  deps: DetailRegionHostDeps<Id>,
): DetailRegionHost<Id> {
  const hosted = new Map<Id, HostedDetailRegion>();
  const drop = (id: Id) => {
    hosted.get(id)?.region.destroy();
    hosted.delete(id);
  };

  return {
    frame(wanted, eye, gatePxPerRad, frameIndex, nowMs) {
      for (const [id, { k }] of hosted) if (wanted.get(id) !== k) drop(id);
      const draws = Object.fromEntries(deps.rows.map((row) => [row.id, null])) as Record<
        Id,
        DetailRegionFrame<Id>['draws'][Id]
      >;
      let busy = false;
      for (const row of deps.rows) {
        const k = wanted.get(row.id);
        if (k === undefined) continue;
        let entry = hosted.get(row.id);
        if (!entry) {
          const region = createDetailRegion({
            device: deps.device,
            requestRender: deps.requestRender,
            attach: deps.attachOf(row.id),
            id: row.id,
            binBaseName: row.binBaseName,
            bricksPerAxis: k,
          });
          entry = { region, k };
          hosted.set(row.id, entry);
        }
        const step = entry.region.frame(eye, gatePxPerRad, frameIndex, nowMs);
        draws[row.id] = step.draw;
        busy ||= step.busy;
      }
      return { draws, busy };
    },
    destroy() {
      for (const id of [...hosted.keys()]) drop(id);
    },
  };
}
