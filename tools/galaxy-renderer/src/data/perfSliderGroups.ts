/**
 * PERF_SLIDER_GROUPS — the PERFORMANCE section's `render.*` sliders, grouped
 * by the render target or tier each knob drives. The Sprites group is not
 * here: its two sliders sit on `lod` and `render.aggregateDivisor` and are
 * written out in `PerfSection`.
 */
import type { PerfSliderGroup } from '../../@types/data/PerfSliderGroup';

const roundedCount = (v: number): string => String(Math.round(v));

export const PERF_SLIDER_GROUPS: readonly PerfSliderGroup[] = [
  {
    title: 'Analytic field',
    sliders: [
      {
        key: 'fieldDivisor',
        label: 'Field target divisor',
        min: 1,
        max: 8,
        step: 1,
        format: roundedCount,
        round: true,
        info: 'The same trade for the ANALYTIC field, on its own target. It goes coarser than the sprites can: the field is a sum of wide Gaussians with no point-like detail to lose, and it is fill-bound, so cost falls as N². The ceiling is bloom fireflies zoomed out, not blur — the ray integral is a POINT sample with no pixel-footprint filtering, so a core narrower than a texel aliases into a value that crosses the bloom threshold.',
      },
      {
        key: 'cutFloor',
        label: 'Cut floor',
        min: 0,
        max: 0.002,
        step: 0.00005,
        format: (v) => v.toExponential(1),
        info: 'A field or HII component is drawn only out to where its own light falls under this level (target units, after exposure). Higher is faster and drops more faint light; 0 draws every component to 4.5 sigma.',
      },
    ],
  },
  {
    title: 'Dust',
    sliders: [
      {
        key: 'dustDivisor',
        label: 'Dust divisor',
        min: 1,
        max: 8,
        step: 1,
        format: roundedCount,
        round: true,
        info: "Its own divisor, separate from the field's: the dust splat is much higher-frequency than the smooth emission field, so it needs a finer target to avoid decimating thin lanes into beads.",
      },
    ],
  },
  {
    title: 'HII',
    sliders: [
      {
        key: 'extrasDivisor',
        label: 'Extras divisor',
        min: 1,
        max: 8,
        step: 1,
        format: roundedCount,
        round: true,
        info: "hiiTex's own divisor — now home to background extras' whole HII contribution alone. An embedded shell is still small and bright by construction, so sharing a coarser target collapses it under a texel and bloom turns the spike into a firefly. 1 (full canvas) is the default for exactly that reason.",
      },
      {
        key: 'shellsDivisor',
        label: 'Shells divisor',
        min: 1,
        max: 8,
        step: 1,
        format: roundedCount,
        round: true,
        info: "The central galaxy's HII shells, split onto their own target/divisor — same firefly reasoning as HII target divisor above, now isolated so shells can be tuned without moving DIG or young stars.",
      },
      {
        key: 'digDivisor',
        label: 'DIG divisor',
        min: 1,
        max: 8,
        step: 1,
        format: roundedCount,
        round: true,
        info: "The diffuse ionized gas veil's own divisor, split off the HII tier's target: DIG is the biggest, softest quads in the tier and the worst overdraw contributor at close zoom, but it is also low-frequency, so it tolerates a much coarser target than shells/young stars do — the opposite trade from Shells/Young divisor.",
      },
      {
        key: 'youngDivisor',
        label: 'Young divisor',
        min: 1,
        max: 8,
        step: 1,
        format: roundedCount,
        round: true,
        info: "The central galaxy's young-stars chain, split onto its own target/divisor — same firefly reasoning as Shells divisor above: a young-stars association is small and bright, not a candidate for a coarser shared target.",
      },
      {
        key: 'hiiNearFadeStart',
        label: 'Near fade start',
        min: 0,
        max: 24,
        step: 0.1,
        format: (v) => v.toFixed(1),
        info: "boundRadius multiple where a component the eye is approaching starts fading, instead of shading its fullscreen-fallback quad at full cost. A different perf lever from the divisors above: it removes whole components' fragment cost near the camera rather than cutting resolution everywhere.",
      },
      {
        key: 'hiiNearFadeEnd',
        label: 'Near fade end',
        min: 0,
        max: 16,
        step: 0.1,
        format: (v) => v.toFixed(1),
        info: "boundRadius multiple where the component has fully collapsed — the physical read past this point is an unresolved wash. End >= start disables the fade. Reach is end times each component's own bound radius, so the big DIG blobs react first.",
      },
    ],
  },
  {
    title: 'Young-star grain',
    sliders: [
      {
        key: 'starGrainFeatureScaleNear',
        label: 'Grain feature near',
        min: 1,
        max: 16,
        step: 0.5,
        format: (v) => v.toFixed(1),
        info: "Multiplier on the baked star-grain point's fixed sigma that sets the point's visible extent — the feature size hiiSplat/starGrain.wesl's per-octave band-limit fades against, not the bare sigma. Calibrated at close approach; the field blends this toward 'Grain feature far' as the camera pulls out.",
      },
      {
        key: 'starGrainFeatureScaleFar',
        label: 'Grain feature far',
        min: 1,
        max: 24,
        step: 0.5,
        format: (v) => v.toFixed(1),
        info: "Same knob as 'Grain feature near', calibrated for whole-galaxy framing instead — one static value can't serve both distances.",
      },
      {
        key: 'starGrainWarpAmp',
        label: 'Grain warp amount',
        min: 0,
        max: 0.6,
        step: 0.01,
        format: (v) => v.toFixed(2),
        info: 'Domain-warp displacement (world units) applied to the star-grain lookup before all three octaves — fixes the grain visibly repeating its own tile. Too large and the warp starts shredding the grain apart instead of just breaking the repeat; that begins around 1x the tile width.',
      },
      {
        key: 'starGrainLodBias',
        label: 'Grain LOD bias',
        min: -3,
        max: 1,
        step: 0.25,
        format: (v) => v.toFixed(2),
        info: 'Mip levels added to every star-grain octave. Negative keeps the speckle sharper further out, at the cost of more fetches. Temporary.',
      },
      {
        key: 'starGrainFootprintAniso',
        label: 'Grain footprint aniso',
        min: 0,
        max: 1,
        step: 0.05,
        format: (v) => v.toFixed(2),
        info: 'Blends the grain footprint from the widest screen axis (0) to the narrowest (1): keeps grazing-angle speckle without a global bias. Temporary.',
      },
      {
        key: 'starGrainMean',
        label: 'Grain mean',
        min: 0.7,
        max: 1.2,
        step: 0.01,
        format: (v) => v.toFixed(2),
        info: 'Multiplies the final grain term; 1 is the mean-1 mip chain, about 0.87 matches the old term brightness. Temporary.',
      },
    ],
  },
];
