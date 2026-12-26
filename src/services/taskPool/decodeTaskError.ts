import { FormatVersionError } from '../../../packages/shared/src/data/formatVersionError';
import type { TaskReply } from './@types/TaskReply';

/**
 * A failed reply as the Error the task threw. A worker's throw arrives as data, so the classes a
 * caller tests with `instanceof` (`retryPolicy`, `installFormatVersionAlert`) are rebuilt here;
 * add a class only when some caller checks for it.
 */
export function decodeTaskError(reply: Extract<TaskReply, { ok: false }>): Error {
  const f = reply.fields;
  if (reply.name === 'FormatVersionError' && f) {
    return new FormatVersionError(
      String(f.format),
      Number(f.found),
      Number(f.expected),
      reply.error,
    );
  }
  return new Error(reply.error);
}
