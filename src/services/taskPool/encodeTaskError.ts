import type { TaskReply } from './@types/TaskReply';

/**
 * A thrown value as a failed reply. Carries the error's `name` and own fields so
 * `decodeTaskError` can rebuild the classes callers check with `instanceof`.
 */
export function encodeTaskError(e: unknown): Extract<TaskReply, { ok: false }> {
  if (!(e instanceof Error)) return { ok: false, error: String(e) };
  const { name: _name, ...fields } = e as Error & Record<string, string | number>;
  return { ok: false, error: e.message, name: e.name, fields };
}
