// @vitest-environment jsdom
/**
 * The frozen-deposit icon names each step mode in words, not only colour or motion, and
 * the container follows the store's mode through off, warming up and frozen.
 */
import { configureStore } from '@reduxjs/toolkit';
import { act, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { describe, expect, it } from 'vitest';
import { rootReducer } from '../../../../../src/store/rootReducer';
import { setFreezeDeposit, setSimParam, setWarmup } from '../../../../../src/state/sim/simSlice';
import FrozenDepositStatusIconContainer from '../../../../../src/ui/containers/sim/FrozenDepositStatusIconContainer';
import FrozenDepositStatusIcon from '../../../../../src/ui/sim/FrozenDepositStatusIcon/FrozenDepositStatusIcon';

describe('FrozenDepositStatusIcon', () => {
  const cases = [
    ['normal', 'deposit runs live'],
    ['warmingUp', 'warming up'],
    ['frozen', 'frozen'],
  ] as const;
  for (const [mode, label] of cases) {
    it(`${mode}: data-mode and accessible name`, () => {
      render(<FrozenDepositStatusIcon size={12} mode={mode} />);
      const icon = screen.getByRole('img', { name: label });
      expect(icon.getAttribute('data-mode')).toBe(mode);
    });
  }
});

describe('FrozenDepositStatusIconContainer', () => {
  it('follows the store: live, then warming up, then frozen', () => {
    const store = configureStore({ reducer: rootReducer });
    render(
      <Provider store={store}>
        <FrozenDepositStatusIconContainer size={12} />
      </Provider>,
    );
    const mode = (): string | null => screen.getByRole('img').getAttribute('data-mode');
    expect(mode()).toBe('normal');

    act(() => {
      store.dispatch(setSimParam({ key: 'depositValue', value: 0 }));
      store.dispatch(setFreezeDeposit(true));
    });
    expect(mode()).toBe('warmingUp');

    act(() => {
      store.dispatch(setWarmup({ done: 5, total: 5 }));
    });
    expect(mode()).toBe('frozen');
  });
});
