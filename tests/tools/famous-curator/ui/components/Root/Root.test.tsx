// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Root } from '../../../../../../tools/famous-curator/ui/components/Root/Root';

vi.mock('../../../../../../tools/famous-curator/ui/App/App', () => ({
  App: () => <input aria-label="crop work" />,
}));
vi.mock('../../../../../../tools/famous-curator/ui/trace/components/TraceApp/TraceApp', () => ({
  TraceApp: () => <p>trace view</p>,
}));

afterEach(() => {
  cleanup();
  location.hash = '';
});

const go = (hash: string): void =>
  act(() => {
    location.hash = hash;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });

describe('Root', () => {
  it('keeps the crop view and its work while the trace view is open', () => {
    render(<Root />);
    const work = screen.getByLabelText<HTMLInputElement>('crop work');
    work.value = 'uncommitted';
    go('#trace');
    expect(screen.getByText('trace view')).toBeTruthy();
    go('');
    expect(screen.getByLabelText<HTMLInputElement>('crop work').value).toBe('uncommitted');
    expect(screen.queryByText('trace view')).toBeNull();
  });

  it('does not start the crop view when the address opens on the trace view', () => {
    location.hash = '#trace';
    render(<Root />);
    expect(screen.queryByLabelText('crop work')).toBeNull();
  });
});
