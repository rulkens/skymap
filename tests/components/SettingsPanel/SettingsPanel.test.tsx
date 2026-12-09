// @vitest-environment jsdom

/**
 * SettingsPanel — composition-order tests (D13).
 *
 * Every container is mocked to a marker `<div>` so the test asserts DOM
 * ORDER only, never a container's own rendering — those live in each
 * container's own test file. The Layers are passed as a prop, so a test installs a stub
 * Layer with a `ui` section without a real composition existing.
 */

import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';

vi.mock('../../../src/components/containers/TierChipContainer', () => ({
  default: () => <div data-testid="tier-chip" />,
}));
vi.mock('../../../src/components/containers/LabelsAndGuidesSectionContainer', () => ({
  default: () => <div data-testid="labels-section" />,
}));
vi.mock('../../../src/components/containers/DisplaySectionContainer', () => ({
  default: () => <div data-testid="display-section" />,
}));
vi.mock('../../../src/components/containers/CameraControlsSectionContainer', () => ({
  default: () => <div data-testid="camera-controls-section" />,
}));

import type { Layer } from '../../../src/@types/engine/layer/Layer';
import { SettingsPanel } from '../../../src/components/SettingsPanel/SettingsPanel';

describe('SettingsPanel — composition order (D13)', () => {
  it('renders a present Layer’s ui section, headed by its entry’s title, before the core sections', () => {
    const layers = [
      {
        name: 'stub',
        ui: [
          {
            slot: 'main',
            content: ({ title }: { title: string }) => (
              <div data-testid="stub-layer-section">{title}</div>
            ),
            title: 'Stub',
          },
        ],
      },
    ] as unknown as readonly Layer<string, unknown>[];
    const { getByTestId, container } = render(<SettingsPanel layers={layers} />);

    const layerEl = getByTestId('stub-layer-section');
    expect(layerEl.textContent).toBe('Stub');
    const coreEl = getByTestId('labels-section');
    // DOCUMENT_POSITION_FOLLOWING: layerEl comes before coreEl.
    expect(layerEl.compareDocumentPosition(coreEl) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(container.querySelectorAll('[data-testid]').length).toBeGreaterThan(1);
  });

  it('renders nothing extra over the empty composition', () => {
    const { queryByTestId } = render(<SettingsPanel layers={[]} />);

    expect(queryByTestId('stub-layer-section')).toBeNull();
  });
});
