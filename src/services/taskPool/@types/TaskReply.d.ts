import type { Plain } from './Plain';

/** TaskReply: worker to main; a task throw arrives as `ok: false` with the message. */
export type TaskReply =
  | { readonly id: number; readonly ok: true; readonly value: Plain }
  | { readonly id: number; readonly ok: false; readonly error: string };
