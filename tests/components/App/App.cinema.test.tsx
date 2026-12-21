// @vitest-environment jsdom
/**
 * App cinema-mode branch (`?cinema`) — the recorder harness screenshots this
 * page, so cinema mode must render ONLY the canvas plus (while a tour runs)
 * the tour overlay, and the debug panel only while `d` has summoned it. The HUD
 * chrome must not exist in the DOM at all; the CSS-hide route (`uiStackHidden`)
 * would leave it findable and able to bleed into captures.
 *
 * Mock surface — deliberately minimal, everything else is real:
 *
 *   - `isCinemaMode` is module-mocked because App reads it per render;
 *     flipping `mockReturnValue` is how one file covers both cinema and
 *     normal mode without `vi.resetModules` gymnastics.
 *   - `useEngine` is mocked because jsdom has no WebGPU. The ref pair it
 *     returns is App's whole contract with it; `engineHandleRef` is shared so
 *     one test can stand in a constructed engine.
 *   - `LazyDebugPanelContainer` is a stub: the panel's own tree needs a live
 *     engine; here only its mount gate is under test.
 *   - `window.matchMedia` is stubbed (jsdom omits it) for `useIsMobile` —
 *     same technique as InfoCard.mobile.test.tsx.
 *
 * The store is the real `createAppStore`, seeded with a splash-dismissed ui
 * slice so the normal-mode regression test exercises the HUD tree (splash-up
 * would be a different scenario; the splash gate itself is covered in
 * tests/state/ui/buildInitialUiState.test.ts).
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { Provider } from 'react-redux';
import { App } from '../../../src/components/App/App';
import { createAppStore } from '../../../src/store/createAppStore';
import { tourStarted, dwellStarted } from '../../../src/state/tour/tourSlice';
import { takeoverStarted } from '../../../src/state/takeover/takeoverActions';
import { setDebugPanelOpen } from '../../../src/state/ui/uiSlice';
import { isCinemaMode } from '../../../src/utils/url/isCinemaMode';
import type { UseEngineReturn } from '../../../src/@types/engine/UseEngineReturn';

vi.mock('../../../src/utils/url/isCinemaMode', () => ({
  isCinemaMode: vi.fn<() => boolean>(() => false),
}));

const engineHandleRef: UseEngineReturn['handleRef'] = { current: null };
vi.mock('../../../src/hooks/useEngine', () => ({
  useEngine: (): UseEngineReturn => ({
    canvasRef: { current: null },
    handleRef: engineHandleRef,
  }),
}));

vi.mock('../../../src/components/containers/LazyDebugPanelContainer', () => ({
  default: () => <div data-testid="debug-panel" />,
}));

// jsdom omits matchMedia; useIsMobile calls it at mount. Desktop (false)
// keeps the normal-mode HUD in its default layout.
function stubMatchMedia(matches = false): void {
  window.matchMedia = vi.fn<(query: string) => MediaQueryList>(
    (query: string) =>
      ({
        matches,
        media: query,
        onchange: null,
        addEventListener: vi.fn<MediaQueryList['addEventListener']>(),
        removeEventListener: vi.fn<MediaQueryList['removeEventListener']>(),
        addListener: vi.fn<MediaQueryList['addListener']>(),
        removeListener: vi.fn<MediaQueryList['removeListener']>(),
        dispatchEvent: vi.fn<MediaQueryList['dispatchEvent']>(),
      }) as unknown as MediaQueryList,
  );
}

type Store = ReturnType<typeof createAppStore>['store'];

// Splash pre-dismissed: SplashContainer renders null, so the normal-mode
// test asserts on the HUD proper rather than the splash overlay.
function makeStore(): Store {
  return createAppStore({
    ui: {
      paletteOpen: false,
      uiHidden: false,
      debugPanelOpen: false,
      paletteTab: 'highlights',
      splash: { visible: false, dismissedVersion: 1 },
      learnedGestures: { look: false, zoom: false },
    },
  }).store;
}

function renderApp(store: Store): ReturnType<typeof render> {
  return render(
    <Provider store={store}>
      <App />
    </Provider>,
  );
}

// Stable DOM hooks for the HUD chrome — aria-labels, not CSS-module class
// fragments (mangled names aren't a contract). querySelector, not role
// queries, because splash/palette transitions toggle aria-hidden and the
// contract under test is DOM existence, not accessibility-tree visibility.
const HUD_SELECTORS: readonly string[] = [
  '[aria-label="Search galaxies, stars, planets, and clusters"]', // SearchTrigger
  '[aria-label="About CosmoMap"]', // AboutPill
  '[aria-label="Navigation cheatsheet"]', // NavigationPanel
  '[aria-label="Scale reference"]', // ScaleBar
];

beforeEach(() => {
  stubMatchMedia();
  engineHandleRef.current = null;
});

describe('App cinema mode', () => {
  it('cinema mode mounts only the canvas (no HUD chrome)', () => {
    vi.mocked(isCinemaMode).mockReturnValue(true);
    const { container } = renderApp(makeStore());

    expect(container.querySelector('canvas#c')).not.toBeNull();
    for (const selector of HUD_SELECTORS) {
      expect(container.querySelector(selector)).toBeNull();
    }
    // StatusBar renders only unhealthy engine states (role alert/status);
    // assert none regardless of state.
    expect(container.querySelector('[role="alert"], [role="status"]')).toBeNull();
    // Blanket guard: with no tour running there is no interactive chrome at
    // all — anything clickable here would end up in the recording.
    expect(container.querySelectorAll('button')).toHaveLength(0);
  });

  it('cinema mode mounts the debug panel only while it is open and the engine is up', () => {
    vi.mocked(isCinemaMode).mockReturnValue(true);
    const store = makeStore();
    engineHandleRef.current = {} as NonNullable<UseEngineReturn['handleRef']['current']>;
    const { queryByTestId } = renderApp(store);
    expect(queryByTestId('debug-panel')).toBeNull();

    act(() => {
      store.dispatch(setDebugPanelOpen(true));
    });
    expect(queryByTestId('debug-panel')).not.toBeNull();
  });

  it('cinema mode mounts TourOverlayContainer while a tour is active — captions only', () => {
    vi.mocked(isCinemaMode).mockReturnValue(true);
    const store = makeStore();
    // `webShowcase` is a real registry tour — same seed as the
    // TourOverlayContainer suite. `tourStarted` seeds the beat/caption
    // bookkeeping; `takeoverStarted` is what `selectTourActive` (App's mount
    // gate) actually reads now — both are `runTakeoverSaga`/`tourBodySaga` writes,
    // driven directly here rather than through the saga. The dwell landing
    // (nonce bump) is what reveals the caption; mid-fly it is hidden by design.
    store.dispatch(tourStarted());
    store.dispatch(takeoverStarted({ kind: 'tour', id: 'webShowcase' }));
    store.dispatch(dwellStarted({ dwellSec: 8 }));
    const { container, getByText, queryByText } = renderApp(store);

    // The caption proves the overlay mounted: beat-0 title (the label line).
    expect(getByText('The Milky Way')).toBeInTheDocument();
    // Cinema is captions ONLY: no beat counter ("· 01 / 03") and no
    // transport buttons — they'd render straight into the recording.
    expect(queryByText(/\d{2} \/ \d{2}/)).toBeNull();
    expect(container.querySelectorAll('button')).toHaveLength(0);
    for (const selector of HUD_SELECTORS) {
      expect(container.querySelector(selector)).toBeNull();
    }
  });

  it('normal mode still mounts the HUD', () => {
    vi.mocked(isCinemaMode).mockReturnValue(false);
    const { container } = renderApp(makeStore());

    expect(container.querySelector('canvas#c')).not.toBeNull();
    for (const selector of HUD_SELECTORS) {
      expect(container.querySelector(selector)).not.toBeNull();
    }
  });

  // One HUD per width: the phone's dock replaces the desktop panels, never joins them.
  it('swaps the desktop panels for the dock on a phone', () => {
    vi.mocked(isCinemaMode).mockReturnValue(false);
    stubMatchMedia(true);
    const { container } = renderApp(makeStore());

    expect(container.querySelector('nav[aria-label="Dock"]')).not.toBeNull();
    expect(container.querySelector('[aria-label="Navigation cheatsheet"]')).toBeNull();
    expect(container.querySelector('[aria-label="Scale reference"]')).toBeNull();
  });
});
