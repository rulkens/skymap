// @vitest-environment jsdom
//
// InfoCard — Zone of Avoidance routing tests. A zoneOfAvoidance selection
// renders the ZoA detail card (headline + description); unlike every other
// card target, it never wires a Focus/Fly-here affordance, since the
// band has no x/y/z to fly to (see ZoneOfAvoidanceInfo's doc comment). That's
// the one behavior worth a regression test — a future edit re-adding `onFocus`
// without a real position would silently produce a dead button.

import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { createElement } from 'react';
import InfoCard from '../../../src/components/InfoCard/InfoCard';
import { zoneOfAvoidanceLayer } from '../../../src/layers/zoneOfAvoidance/layer';
import { ZONE_OF_AVOIDANCE_INFO } from '../../../src/data/zoneOfAvoidance/zoneOfAvoidanceInfo';
import { zoneOfAvoidanceSelectionKinds } from '../../../src/layers/zoneOfAvoidance/selection/kinds';

const ZOA_TARGET = zoneOfAvoidanceSelectionKinds[0]!.toFocusable({ type: 'zoneOfAvoidance' });

const LAYERS = [zoneOfAvoidanceLayer];

describe('InfoCard Zone of Avoidance', () => {
  it('renders the Zone of Avoidance card for a zoneOfAvoidance selection', () => {
    render(createElement(InfoCard, { layers: LAYERS, hovered: null, selected: ZOA_TARGET }));
    expect(screen.getByText(ZONE_OF_AVOIDANCE_INFO.displayName)).toBeInTheDocument();
    expect(screen.getByText(ZONE_OF_AVOIDANCE_INFO.description)).toBeInTheDocument();
    // "Learn more" Wikipedia link — same WikipediaRow the body/famous-star cards use.
    expect(screen.getByRole('link', { name: 'Wikipedia' })).toHaveAttribute(
      'href',
      'https://en.wikipedia.org/wiki/Zone_of_Avoidance',
    );
  });

  it('the Zone of Avoidance card renders no Focus/Fly-here affordance', () => {
    render(
      createElement(InfoCard, {
        layers: LAYERS,
        hovered: null,
        selected: ZOA_TARGET,
        onFocus: () => {},
      }),
    );
    expect(screen.queryByText('Focus')).toBeNull();
  });
});
