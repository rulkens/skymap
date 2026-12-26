import type { HistoryEntry } from './HistoryEntry';

/** The draft's undo and redo stacks, newest last. */
export type DraftHistory = {
  readonly past: readonly HistoryEntry[];
  readonly future: readonly HistoryEntry[];
};
