import type { CellPart } from '../../../@types/cell/CellPart';

/** Whether `part`'s Model row carries its colour's swatch: the first row of its table to read the
 * colour does, so parts sharing one (the five cone parts) get one swatch, not five. */
export function carriesSwatch(parts: readonly CellPart[], part: CellPart): boolean {
  return parts.find((other) => other.colour === part.colour) === part;
}
