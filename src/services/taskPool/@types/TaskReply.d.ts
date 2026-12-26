import type { Plain } from './Plain';

/** TaskReply: worker to main, paired with its job by the slot; a task throw is `ok: false` with the message, plus the error's `name` and own fields. */
export type TaskReply =
  | { readonly ok: true; readonly value: Plain }
  | {
      readonly ok: false;
      readonly error: string;
      readonly name?: string;
      readonly fields?: Readonly<Record<string, string | number | boolean>>;
    };
