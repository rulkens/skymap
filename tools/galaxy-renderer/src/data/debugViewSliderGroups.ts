import type { DebugViewKind } from '../../../../src/layers/milkyWay/field/header/@types/DebugViewKind';
import type { RenderSliderGroup } from '../../@types/data/RenderSliderGroup';
import type { RenderSliderSpec } from '../../@types/data/RenderSliderSpec';
import { DEBUG_VIEWS } from './debugViews';

const twoDecimals = (v: number): string => v.toFixed(2);
const oneDecimal = (v: number): string => v.toFixed(1);

/** A view's crossfade weight in [0,1]: 0 is pure galaxy, 1 the debug layer alone. */
const viewSlider = (kind: DebugViewKind): RenderSliderSpec => ({
  bag: 'render',
  key: DEBUG_VIEWS[kind].intensityKey,
  label: DEBUG_VIEWS[kind].label,
  min: 0,
  max: 1,
  step: 0.05,
  format: twoDecimals,
  info: DEBUG_VIEWS[kind].info,
});

/** The ISM map's channel-isolation weights, same range as the view weights. */
const channelSlider = (
  key: Extract<RenderSliderSpec['key'], `ismMap${string}Weight`>,
  label: string,
  info: string,
): RenderSliderSpec => ({
  bag: 'render',
  key,
  label,
  min: 0,
  max: 1,
  step: 0.05,
  format: twoDecimals,
  info,
});

/**
 * The DEBUG VIEWS section's sliders, grouped by what each knob drives; the four
 * view weights blend independently (`RenderSettings` carries the contract).
 * Orientation stays last.
 */
export const DEBUG_VIEW_SLIDER_GROUPS: readonly RenderSliderGroup[] = [
  { title: 'Dust', sliders: [viewSlider('dust')] },
  {
    title: 'ISM map',
    sliders: [
      viewSlider('ismMap'),
      channelSlider(
        'ismMapGasWeight',
        'ISM map · gas',
        "Isolates the gas channel: unspent ISM fuel, driven to 0 by an ignition and refilled over 1/gasRegen steps. Blue, the palette's dimmest colour by a wide margin — zero the other three to see it at all.",
      ),
      channelSlider(
        'ismMapStarsWeight',
        'ISM map · stars',
        'Isolates the young-stars channel: an advected tracer deposited at SF events and decaying over the run. Yellow, and usually what washes out the gas channel in the combined view.',
      ),
      channelSlider(
        'ismMapActivityWeight',
        'ISM map · activity',
        'Isolates the activity channel: the accumulated trace of every front that passed, decayed per step by activityDecay. This is the channel dust placement actually reads. Bright magenta, the single brightest channel in the combined view — zero the other three to isolate it, though it rarely needs isolating.',
      ),
      channelSlider(
        'ismMapDustWeight',
        'ISM map · dust',
        "Isolates the conserved dust channel (the packed texel's own .w lane, since 9aa9fe5d): swept dust, unclamped past ambient — rims legitimately overshoot to the 8.0 ceiling. Green. Lower the weight to bring rim overshoot back into a readable range.",
      ),
      channelSlider(
        'ismMapSeedingViewWeight',
        'ISM map · seeding',
        "NOT a channel isolation like the four above — this is the exact composite density dust placement consumes: overshoot/meanOvershoot, the swept-dust channel's excess above the generator's ambient pedestal. Shows what the raw channels can't: an ambient pedestal glows green in the dust channel above without contributing any placement mass. White. Shows the density BEFORE texel-area weighting — the CDF multiplies by area, so outer texels weigh more in placement than they glow here.",
      ),
    ],
  },
  { title: 'Bubble', sliders: [viewSlider('bubble')] },
  {
    title: 'Orientation',
    sliders: [
      viewSlider('orientation'),
      {
        bag: 'render',
        key: 'orientationSigmaDerivTexels',
        label: 'Orientation sigma (deriv)',
        min: 0.5,
        max: 6,
        step: 0.1,
        format: oneDecimal,
        info: "Gaussian sigma (ismMap grid texels) for the pass chain's field-smoothing stage, before the central-difference gradient. Moving it re-runs the pass chain — and the dust rebuild, if seeding is on.",
      },
      {
        bag: 'render',
        key: 'orientationSigmaIntegTexels',
        label: 'Orientation sigma (integ)',
        min: 0.5,
        max: 12,
        step: 0.1,
        format: oneDecimal,
        info: 'Gaussian sigma (ismMap grid texels) for the tensor-smoothing stage, after Jxx/Jxy/Jyy are built. Conventionally 2-3x the derivative sigma. Moving it re-runs the pass chain — and the dust rebuild, if seeding is on.',
      },
    ],
  },
];
