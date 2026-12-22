import type { DustSelectRow } from '../@types/DustSelectRow';

/** Types a row against its own option type, then erases it so rows of different `V` share one list.
 *  The one cast lives here: a row's `read` and `write` still agree on `V` at the call site. */
export function dustSelectRow<V extends string>(row: DustSelectRow<V>): DustSelectRow {
  return row as unknown as DustSelectRow;
}
