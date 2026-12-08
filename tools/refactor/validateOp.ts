import { normaliseAddress } from '../utils/refactor/normaliseAddress';
import { parseTarget } from '../utils/refactor/parseTarget';
import type { Subcommand } from './@types/Subcommand';

type Row = Pick<Subcommand, 'name' | 'accepts' | 'arity' | 'usage'>;

/**
 * What is wrong with one op's arguments, or null. `usage` errors print with the usage
 * text, a `refusal` prints alone. Runs before the engine opens, so a typo fails at once;
 * the file check is skipped in a batch, where an earlier entry may have created the file.
 */
export function validateOp(
  rows: readonly Row[],
  op: { row: Row; positionals: readonly string[]; root: string; batch: boolean },
): { kind: 'usage' | 'refusal'; message: string } | null {
  const { row, positionals, root, batch } = op;
  const [target] = positionals;
  if (target === undefined || positionals.length < row.arity) {
    return { kind: 'usage', message: `refactor ${row.name}: missing arguments.\n  ${row.usage}` };
  }
  const parsed = parseTarget(target);
  if (parsed.kind !== row.accepts) {
    const use = rows.filter((other) => other.accepts === parsed.kind).map((other) => other.name);
    const noun = parsed.kind === 'prop' ? 'property' : 'symbol';
    return {
      kind: 'usage',
      message: `refactor ${row.name}: '${target}' is a ${noun} address; use ${use.join(', ')}.`,
    };
  }
  if (!batch) {
    const normal = normaliseAddress(root, parsed);
    if (!normal.ok) return { kind: 'refusal', message: normal.refusal };
  }
  return null;
}
