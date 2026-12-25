// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Root } from '../../../../tools/famous-curator/ui/components/Root/Root';

vi.mock('../../../../tools/famous-curator/ui/App/App', () => ({ App: () => <p>crop view</p> }));
vi.mock('../../../../tools/famous-curator/ui/containers/trace/TracePanelsContainer', () => ({
  TracePanelsContainer: () => null,
}));
vi.mock('../../../../tools/famous-curator/ui/trace/utils/loadTraceImages', () => ({
  loadTraceImages: async () => ({ width: 100, height: 100, photoUrl: 'blob:x' }),
}));

const disc = { centerPx: [50, 50], radiusPx: 40, paDeg: 0, axisRatio: 1 };
let answer = 500;
let puts = 0;

beforeEach(() => {
  answer = 500;
  puts = 0;
  localStorage.clear();
  URL.revokeObjectURL = () => {};
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const id = url.split('/').at(-1)!;
    if (init?.method) {
      puts++;
      const body = answer === 200 ? { hash: 'h1' } : { error: 'disk full' };
      return new Response(JSON.stringify(body), { status: answer });
    }
    const subject = { id, photo: { disc }, annotation: null, annotationHash: 'none' };
    const body =
      id === 'subjects'
        ? { subjects: [{ id: 'm1', name: 'M1', status: 'new' }] }
        : { ...subject, trace: null, dust: null };
    return new Response(JSON.stringify(body));
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  history.replaceState(null, '', '/');
});

/** The trace view on its galaxy, with one change not yet written. */
async function edited() {
  history.replaceState(null, '', '#trace');
  render(<Root />);
  const done = await screen.findByRole<HTMLButtonElement>('button', { name: 'Done' });
  await waitFor(() => expect(done.disabled).toBe(false));
  fireEvent.click(done);
}

/** As Back or a hand-edited address does; resolves once the page has heard of it. */
async function leave() {
  const heard = new Promise((done) => window.addEventListener('hashchange', done, { once: true }));
  location.hash = '';
  await heard;
}

describe('leaving the trace view by the address', () => {
  it('is undone while a save has failed, with the reason still shown', async () => {
    await edited();
    await screen.findByText('disk full', {}, { timeout: 3000 });
    await leave();
    await new Promise((done) => setTimeout(done, 50));
    expect(location.hash).toBe('#trace/m1');
    expect(screen.queryByText('crop view')).toBeNull();
    expect(screen.getByText('disk full')).toBeTruthy();
  });

  // Chromium ran `Root`'s listener before this view's, and React unmounted the view in between.
  it('puts the address back before any hashchange listener reads it', async () => {
    const seen: string[] = [];
    const read = (): void => void seen.push(location.hash);
    window.addEventListener('hashchange', read, true);
    await edited();
    await screen.findByText('disk full', {}, { timeout: 3000 });
    await leave();
    window.removeEventListener('hashchange', read, true);
    expect(seen).toEqual(['#trace/m1']);
  });

  it('writes a waiting change first, then goes', async () => {
    answer = 200;
    await edited();
    await leave();
    await screen.findByText('crop view');
    expect(puts).toBe(1);
  });

  it('stays when that write then fails', async () => {
    await edited();
    await leave();
    await screen.findByText('disk full');
    expect(location.hash).toBe('#trace/m1');
    expect(screen.queryByText('crop view')).toBeNull();
  });
});
