// @vitest-environment jsdom
/**
 * The Simulation header icon swaps its loop-play glyph for the hourglass while the
 * frozen deposit warms up, and stops claiming the sim runs.
 */
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import SimulationStatusIcon from '../../../../../src/ui/sim/SimulationStatusIcon/SimulationStatusIcon';

describe('SimulationStatusIcon', () => {
  it('running: the loop-play glyph turns', () => {
    const { container } = render(
      <SimulationStatusIcon size={12} running zone="good" warmingUp={false} />,
    );
    const root = container.firstElementChild!;
    expect(root.getAttribute('data-running')).toBe('true');
    expect(root.getAttribute('data-warming-up')).toBeNull();
    expect(container.querySelectorAll('path').length).toBe(2);
  });
  it('warming up: the hourglass replaces it and the run flag drops', () => {
    const { container } = render(<SimulationStatusIcon size={12} running zone="good" warmingUp />);
    const root = container.firstElementChild!;
    expect(root.getAttribute('data-warming-up')).toBe('true');
    expect(root.getAttribute('data-running')).toBeNull();
    expect(container.querySelectorAll('path').length).toBe(1);
  });
});
