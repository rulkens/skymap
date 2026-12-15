/**
 * DEBUG_VIEWS — the one place the four debug overlays are enumerated:
 * `debugGalaxyWeight`'s `Math.max`, `deriveFrameView`'s weight object,
 * `setRender`'s edge triggers and `drawFrame`'s pass gates all read off it,
 * so a fifth view is one new row here. A `Record` keyed by `DebugViewKind`,
 * not an array: the compiler then demands a row per kind. The `label`/`info`
 * strings live here rather than in DebugViewsSection so the panel can read
 * them without a second copy — its four view sliders are deliberately
 * interleaved with non-view ones (the ISM channel sliders, the orientation
 * group), so it cannot simply map this table.
 */

import type { DebugViewKind } from '../../../../src/layers/milkyWay/field/header/@types/DebugViewKind';
import type { DebugViewSpec } from '../../@types/data/DebugViewSpec';

export const DEBUG_VIEWS: Readonly<Record<DebugViewKind, DebugViewSpec>> = {
  dust: {
    intensityKey: 'dustViewIntensity',
    label: 'Dust view',
    info: "Crossfades in the primary galaxy's dust-column map (a hot JWST/MIRI-ish palette) over the normal view. 0 is pure galaxy, 1 the map alone. Only has an effect while the analytic model pill is on.",
  },
  ismMap: {
    intensityKey: 'ismMapViewIntensity',
    label: 'ISM map view',
    info: "Crossfades in the ISM-map generator's log-polar output, same seam as the dust view. Whichever generator is active also seeds the dust and the orientation field, so this is where to look when either of those reads wrong.",
  },
  orientation: {
    intensityKey: 'orientationViewIntensity',
    label: 'Orientation view',
    info: "Crossfades in the direction the ISM map's activity runs at each point: hue is the direction, brightness is how strongly it runs that way. Long ribbons of one hue tracing an arm or a spur mean the direction is real; fine rainbow speckle, or black, means there is none to measure there — black is also what a saturated activity channel looks like. Dust sprites are stretched along this direction whenever a generator is running, so what looks wrong here shows up as misaligned dust.",
  },
  bubble: {
    intensityKey: 'bubbleViewIntensity',
    label: 'Bubble view',
    info: "Crossfades in the SF-event catalog's own bubble/cavity placements — a second, independent star-formation model nobody has ever seen, resolved from the same events the ISM-map generator never reads. Dashed violet shells are old relic bubbles, solid cyan shells are actively-swept HII cavities. The only way to compare this model against the ISM map view above.",
  },
};

/**
 * The kinds, in declaration order. `Object.keys` widens to `string[]`, so the
 * assertion is unavoidable — it is sound because the Record above is total
 * over the union.
 */
export const DEBUG_VIEW_KINDS = Object.keys(DEBUG_VIEWS) as readonly DebugViewKind[];
