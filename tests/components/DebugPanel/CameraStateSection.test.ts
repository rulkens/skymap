// @vitest-environment jsdom

/**
 * CameraStateSection — the two contracts the rebuild is built on: degrees on
 * screen but full-precision RADIANS in `copy JSON` off the SAME model (a paste
 * that disagrees with the screen is worse than no paste), and grill Q8's
 * north-up-off rule — the field's target stays on the row, marked, rather than
 * blanking to an em-dash.
 */

import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { createElement, type ReactNode } from 'react';
import { Provider } from 'react-redux';

import CameraStateSection from '../../../src/components/DebugPanel/CameraStateSection';
import { rootReducer } from '../../../src/store/rootReducer';
import { setCameraTuning } from '../../../src/state/camera/cameraIntentSlice';
import { encodeFramedPose } from '../../../src/utils/url/encodeFramedPose';
import type { CameraDebugSnapshot } from '../../../src/@types/camera/debug/CameraDebugSnapshot';
import { QUIET_CAMERA_DEBUG_SNAPSHOT } from '../../fixtures/camera/quietCameraDebugSnapshot';
import { asSurfaceSiteId } from '../../../src/utils/scene/asSurfaceSiteId';

afterEach(() => {
  delete (navigator as { clipboard?: unknown }).clipboard;
  vi.unstubAllGlobals();
});

/** 0.5235987755982988 rad = 30.0°: the degrees column and the radian dump differ visibly. */
const HEADING_RAD = Math.PI / 6;

const SNAP: CameraDebugSnapshot = {
  ...QUIET_CAMERA_DEBUG_SNAPSHOT,
  hOverR: 0.3,
  altitudeM: 1_911_300,
  bandUpWeight: 0.5,
  dofs: {
    bodyId: null,
    hOverR: 0.3,
    heading: { currentRad: HEADING_RAD, targetRad: 0, residualRad: HEADING_RAD },
    tilt: { currentRad: 0, targetRad: 0, residualRad: 0 },
    // Roll's target is independent of its current, so a blanked target cell shows.
    roll: { currentRad: 0.1, targetRad: -0.2, residualRad: 0.3 },
  },
  deltas: {
    ...QUIET_CAMERA_DEBUG_SNAPSHOT.deltas,
    heading: { deltaRad: 0, peakAbsRad: HEADING_RAD },
  },
};

function renderSection(northUp = true) {
  const store = configureStore({ reducer: rootReducer });
  store.dispatch(setCameraTuning({ northUp }));
  return render(createElement(CameraStateSection, { cameraDebug: () => SNAP }), {
    wrapper: ({ children }: { children: ReactNode }) =>
      createElement(Provider, { store, children }),
  });
}

describe('CameraStateSection', () => {
  it('shows degrees on screen and dumps the same numbers as full-precision radians', async () => {
    const writeText = vi.fn((_text: string) => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });

    const { getByText, container } = renderSection();
    expect(container.textContent).toContain('30.0°');
    expect(container.textContent).not.toContain(String(HEADING_RAD));

    fireEvent.click(getByText('copy JSON'));
    const dump = writeText.mock.calls[0]![0];
    expect(dump).toContain(`heading: current=${HEADING_RAD}`);
    expect(dump).toContain(`peak=${HEADING_RAD}`);
    // Degrees are a screen affordance only — a pasted report must not carry them.
    expect(dump).not.toContain('30.0°');
  });

  it('copies the same share URL the l-key logs, independent of the copy-all feedback', async () => {
    vi.stubGlobal('location', { origin: 'https://cosmomap.test', pathname: '/', search: '' });
    const writeText = vi.fn((_text: string) => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });

    const { getByText, findByText } = renderSection();
    fireEvent.click(getByText('copy URL'));

    const url = writeText.mock.calls[0]![0] as string;
    expect(url.startsWith('https://cosmomap.test/#')).toBe(true);
    expect(url).toContain(`pose=${encodeFramedPose(SNAP.framed)}`);
    // The click resolves the clipboard promise on a microtask; findByText waits for it.
    expect(await findByText('copied ✓')).toBeTruthy();
    // The other button's own feedback is untouched by this click.
    expect(getByText('copy JSON')).toBeTruthy();
  });

  it('keeps the heading/roll targets on the row, marked, while north-up is off', () => {
    const { container } = renderSection(false);
    expect(container.textContent).toContain('(off)');
    // Q8: the target is a property of the field, not of whether it is applied —
    // the roll row keeps both its target and its residual, not an em-dash.
    expect(container.textContent).toContain('-11.5°');
    expect(container.textContent).toContain('17.2°');
  });

  it('labels a site frame site:<id> and shows its eye height above the tangent plane', () => {
    const store = configureStore({ reducer: rootReducer });
    const siteSnap: CameraDebugSnapshot = {
      ...SNAP,
      framed: {
        frame: { site: asSurfaceSiteId('curiosity') },
        pose: {
          siteId: asSurfaceSiteId('curiosity'),
          headingRad: 0.7,
          elevationRad: 0.2,
          rangeM: 12,
        },
      },
      sitePose: {
        siteId: asSurfaceSiteId('curiosity'),
        headingRad: 0.7,
        elevationRad: 0.2,
        rangeM: 12,
      },
    };
    const { container } = render(
      createElement(CameraStateSection, { cameraDebug: () => siteSnap }),
      {
        wrapper: ({ children }: { children: ReactNode }) =>
          createElement(Provider, { store, children }),
      },
    );

    expect(container.textContent).toContain('site:curiosity');
    expect(container.textContent).toContain(`${(12 * Math.sin(0.2)).toFixed(2)} m`);
  });
});
