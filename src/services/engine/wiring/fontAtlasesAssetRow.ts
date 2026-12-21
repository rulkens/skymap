import type { EngineSubsystemHandles } from '../../../@types/engine/handles/EngineSubsystemHandles';
import type { AssetWiringRow } from '../../../@types/loading/AssetWiringRow';

/**
 * Core's asset row for the MSDF font atlases. Always demanded and ranked first of all: text is
 * seen at first paint. Nothing commits: the label paths read the slot each frame.
 */
export function fontAtlasesAssetRow(
  subsystems: Pick<EngineSubsystemHandles, 'fontAtlases'>,
): AssetWiringRow {
  return {
    key: 'font-atlases',
    slot: subsystems.fontAtlases as AssetWiringRow['slot'],
    req: () => undefined,
    demand: 'always',
    priority: -2,
  };
}
