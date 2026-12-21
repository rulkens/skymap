// @vitest-environment jsdom

/** The DebugPanel's dust view select: picking a view writes it and shows only that view's sliders. */

import { describe, it, expect } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import InterstellarDustTuningSectionContainer from '../../../../../src/layers/interstellarDust/controls/ui/InterstellarDustTuningSectionContainer';
import { createTestStore } from '../../../../support/createTestStore';
import { selectInterstellarDust } from '../../../../../src/layers/interstellarDust/state/interstellarDust/selectors';

const sliders = (container: HTMLElement) =>
  [...container.querySelectorAll<HTMLInputElement>('input[type=range]')].map((s) =>
    s.getAttribute('aria-label'),
  );

describe('InterstellarDustTuningSectionContainer', () => {
  it("shows only the selected view's sliders", () => {
    const { store } = createTestStore();
    const { container, getByLabelText } = render(
      <Provider store={store}>
        <InterstellarDustTuningSectionContainer />
      </Provider>,
    );
    const select = getByLabelText('View') as HTMLSelectElement;
    expect([...select.options].map((o) => o.text)).toEqual(['Extinction', 'Glow', 'Density']);
    expect(select.value).toBe('extinction');
    expect(sliders(container)).toEqual([
      'Extinction density',
      'Extinction resolution',
      'R_V',
      'Redness',
    ]);

    fireEvent.change(select, { target: { value: 'glow' } });
    expect(selectInterstellarDust(store.getState()).view).toBe('glow');
    expect(sliders(container)).toEqual([
      'Glow contrast',
      'Glow trim',
      'Glow density',
      'Glow exposure',
    ]);

    fireEvent.change(select, { target: { value: 'density' } });
    expect(selectInterstellarDust(store.getState()).view).toBe('density');
    expect(sliders(container)).toEqual(['Density', 'Contrast']);
  });

  it("offers a palette in the density view only, and writes the density look's", () => {
    const { store } = createTestStore();
    const { getByLabelText, queryByLabelText } = render(
      <Provider store={store}>
        <InterstellarDustTuningSectionContainer />
      </Provider>,
    );
    expect(queryByLabelText('Palette')).toBeNull();
    fireEvent.change(getByLabelText('View'), { target: { value: 'glow' } });
    expect(queryByLabelText('Palette')).toBeNull();

    fireEvent.change(getByLabelText('View'), { target: { value: 'density' } });
    const palette = getByLabelText('Palette') as HTMLSelectElement;
    expect(palette.value).toBe('inferno');
    fireEvent.change(palette, { target: { value: 'magma' } });
    const dust = selectInterstellarDust(store.getState());
    expect(dust.density.paletteId).toBe('magma');
    expect(dust.glow.paletteId).toBe('dust');
  });
});
