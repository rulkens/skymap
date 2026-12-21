import type { TaskReply } from './@types/TaskReply';

/**
 * A thrown value as a failed reply. Carries the error's `name` and its primitive own fields so
 * `decodeTaskError` can rebuild the classes callers check with `instanceof`; anything else on the
 * error (a cause, a function) could fail the structured clone and swallow the reply.
 */
export function encodeTaskError(e: unknown): Extract<TaskReply, { ok: false }> {
  if (!(e instanceof Error)) return { ok: false, error: String(e) };
  const fields: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(e)) {
    if (key === 'name') continue;
    if (['string', 'number', 'boolean'].includes(typeof value)) {
      fields[key] = value as string | number | boolean;
    }
  }
  return { ok: false, error: e.message, name: e.name, fields };
}
