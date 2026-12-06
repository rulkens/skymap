// @vitest-environment jsdom

/** The SettingsPanel's dust switch, clicked through the store (fireEvent.click: jsdom's change
 *  event leaves a controlled checkbox's `checked` alone). */

import { describe, it, expect } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import InterstellarDustSectionContainer from '../../../../../src/layers/interstellarDust/controls/ui/InterstellarDustSectionContainer';
import { createTestStore } from '../../../../support/createTestStore';
import { selectInterstellarDust } from '../../../../../src/layers/interstellarDust/state/interstellarDust/selectors';

describe('InterstellarDustSectionContainer', () => {
  it('the header switch turns the Layer on and off', () => {
    const { store } = createTestStore();
    const { container } = render(
      <Provider store={store}>
        <InterstellarDustSectionContainer title="Interstellar dust" />
      </Provider>,
    );
    const header = container.querySelector<HTMLInputElement>('input[type=checkbox]')!;
    expect(selectInterstellarDust(store.getState()).enabled).toBe(false);

    fireEvent.click(header);
    expect(selectInterstellarDust(store.getState()).enabled).toBe(true);
    expect(header.checked).toBe(true);

    fireEvent.click(header);
    expect(selectInterstellarDust(store.getState()).enabled).toBe(false);
  });
});
