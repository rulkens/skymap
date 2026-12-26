import { describe, it, expect } from 'vitest';
import { DUST_TUNING_FIELDS } from '../../../../../src/layers/interstellarDust/controls/ui/dustTuningFields.constants';
import { createTestStore } from '../../../../support/createTestStore';
import { selectInterstellarDust } from '../../../../../src/layers/interstellarDust/state/interstellarDust/selectors';

// A row wired to the wrong field reads back its neighbour's value instead of the one it wrote.
describe('DUST_TUNING_FIELDS rows', () => {
  const rows = Object.values(DUST_TUNING_FIELDS).flat();

  it.each(rows.map((row) => [row.key, row] as const))('%s reads what it writes', (_key, row) => {
    const { store } = createTestStore();
    const target = row.min + (row.max - row.min) * 0.5;
    store.dispatch(row.write(target));
    const state = store.getState();
    expect(
      row.read({ dust: selectInterstellarDust(state), extinction: state.settings.extinction }),
    ).toBe(target);
  });
});
