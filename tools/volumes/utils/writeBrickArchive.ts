import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { encodeArchiveIndex } from '../../utils/archive/encodeArchiveIndex';
import { planArchiveParts } from '../../utils/archive/planArchiveParts';
import { brickPartFiles } from './brickPartFiles';
import { ARCHIVE_MAX_PART_BYTES } from '../../../src/data/archive/archiveFormat';
import { VOLUME_PYRAMID_DATA_PREFIX } from '../../../src/data/volume/volumePyramidDataPrefix';
import { volumeBrickArchivePath } from '../../../src/utils/volume/volumeBrickArchivePath';
import type { ArchiveEntry } from '../../../src/@types/archive/ArchiveEntry';
import type { VolumePyramidFormat } from '../../../src/@types/data/volume/VolumePyramidFormat';

/** One field+format's level-0 archive under `dataDir`: the parts of every brick's pack entry
 *  (`brickEntryBytes`) in id order, then the index. Old parts go first, so a re-bake with fewer
 *  leaves no tail behind. */
export function writeBrickArchive(
  dataDir: string,
  id: string,
  format: VolumePyramidFormat,
  byId: ReadonlyMap<number, Uint8Array>,
): { readonly entries: ArchiveEntry[]; readonly partCount: number } {
  const sorted = [...byId].sort(([a], [b]) => a - b);
  const plan = planArchiveParts(
    sorted.map(([key, bytes]) => ({ key, length: bytes.length })),
    ARCHIVE_MAX_PART_BYTES,
  );
  const dir = join(dataDir, VOLUME_PYRAMID_DATA_PREFIX);
  mkdirSync(dir, { recursive: true });
  for (const name of brickPartFiles(readdirSync(dir), id, format)) rmSync(join(dir, name));
  const writeOut = (path: string, bytes: Uint8Array) => {
    mkdirSync(dirname(join(dataDir, path)), { recursive: true });
    writeFileSync(join(dataDir, path), bytes);
  };
  for (let part = 0; part < plan.partCount; part++) {
    const members = sorted.filter((_, i) => plan.entries[i]!.part === part).map(([, b]) => b);
    writeOut(volumeBrickArchivePath(id, format, part), Buffer.concat(members));
  }
  writeOut(volumeBrickArchivePath(id, format), encodeArchiveIndex(plan.entries, plan.partCount));
  return plan;
}
