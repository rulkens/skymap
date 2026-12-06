// @vitest-environment jsdom

/** The SettingsPanel's two dust switches, clicked through the store (fireEvent.click: jsdom's
 *  change event leaves a controlled checkbox's `checked` alone). */

import { describe, it, expect } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import InterstellarDustSectionContainer from '../../../../../src/layers/interstellarDust/controls/ui/InterstellarDustSectionContainer';
import { createTestStore } from '../../../../support/createTestStore';
import { selectInterstellarDust } from '../../../../../src/layers/interstellarDust/state/interstellarDust/selectors';

describe('InterstellarDustSectionContainer', () => {
  it('the header switch turns the Layer on and off, and Show glow its glow', () => {
    const { store } = createTestStore();
    const { container, getByLabelText } = render(
      <Provider store={store}>
        <InterstellarDustSectionContainer title="Interstellar dust" />
      </Provider>,
    );
    const header = container.querySelector<HTMLInputElement>('input[type=checkbox]')!;
    const glow = getByLabelText('Show glow') as HTMLInputElement;
    expect(selectInterstellarDust(store.getState())).toMatchObject({
      enabled: false,
      showGlow: false,
    });

    fireEvent.click(header);
    fireEvent.click(glow);
    expect(selectInterstellarDust(store.getState())).toMatchObject({
      enabled: true,
      showGlow: true,
    });
    expect([header.checked, glow.checked]).toEqual([true, true]);

    fireEvent.click(header);
    fireEvent.click(glow);
    expect(selectInterstellarDust(store.getState())).toMatchObject({
      enabled: false,
      showGlow: false,
    });
  });
});
