/** Risk: one drag takes many undos, or an undo hands back a copy that redraws the picture. */
import { describe, expect, it } from 'vitest';
import { pushHistory } from '../../../src/utils/history/pushHistory';
import { redoHistory } from '../../../src/utils/history/redoHistory';
import { startHistory } from '../../../src/utils/history/startHistory';
import { undoHistory } from '../../../src/utils/history/undoHistory';

const start = { at: 0 };
const drag = (from: ReturnType<typeof startHistory<{ at: number }>>, step: string) =>
  Array.from({ length: 60 }, (_, i) => ({ at: i + 1 })).reduce(
    (history, value) => pushHistory(history, value, step),
    from,
  );

describe('history', () => {
  it('makes a drag of 60 moves one undo, and two drags two', () => {
    const once = drag(startHistory(start), 'drag-1');
    expect(undoHistory(once).now).toBe(start);
    const twice = drag(once, 'drag-2');
    expect(undoHistory(twice).now).toBe(once.now);
    expect(undoHistory(undoHistory(twice)).now).toBe(start);
    expect(redoHistory(undoHistory(twice)).now).toBe(twice.now);
  });

  it('drops the redo list on a new edit after an undo', () => {
    const back = undoHistory(drag(startHistory(start), 'slider'));
    const edited = pushHistory(back, { at: -1 }, 'slider');
    expect(redoHistory(edited)).toBe(edited);
    expect(undoHistory(edited).now).toBe(start);
  });
});
