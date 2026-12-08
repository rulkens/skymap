/**
 * PerfSection — the PERFORMANCE (LOD) knobs, clustered by the render target or
 * tier each one drives: sprites (the `lod` bag and the star target), then the
 * `PERF_SLIDER_GROUPS` table (analytic field, dust, HII, young-star grain).
 * The copy payload lists every knob flat, whatever its group.
 */
import type { ReactNode } from 'react';
import type { RenderSettings } from '../../../@types/engine/RenderSettings';
import type { PerfSliderSpec } from '../../../@types/data/PerfSliderSpec';
import { useAppDispatch, useAppSelector } from '../../state/hooks';
import { lodPatched } from '../../state/slices/lodSlice';
import { renderPatched } from '../../state/slices/renderSlice';
import { sectionToggled } from '../../state/slices/uiSlice';
import { PERF_SLIDER_GROUPS } from '../../data/perfSliderGroups';
import CollapsibleSection from '../../../../../src/components/common/CollapsibleSection/CollapsibleSection';
import ParamSlider from '../../../../../packages/shared/src/components/common/ParamSlider/ParamSlider';
import SliderGroup from '../../../../../src/components/common/SliderGroup/SliderGroup';

function PerfSection(): ReactNode {
  const dispatch = useAppDispatch();
  const render = useAppSelector((state) => state.render);
  const lod = useAppSelector((state) => state.lod);
  const ui = useAppSelector((state) => state.ui);

  const renderPerfSlider = (spec: PerfSliderSpec): ReactNode => (
    <ParamSlider
      key={spec.key}
      label={spec.label}
      value={render[spec.key]}
      min={spec.min}
      max={spec.max}
      step={spec.step}
      format={spec.format}
      onChange={(v) =>
        dispatch(
          renderPatched({ [spec.key]: spec.round ? Math.round(v) : v } as Partial<RenderSettings>),
        )
      }
      path={`render.${spec.key}`}
      info={spec.info}
    />
  );

  return (
    <CollapsibleSection
      title="PERFORMANCE (LOD)"
      open={ui.openSections.perf}
      onToggle={() => dispatch(sectionToggled('perf'))}
      copyPayload={{
        lod: { lodApparent: lod.lodApparent },
        render: {
          aggregateDivisor: render.aggregateDivisor,
          fieldDivisor: render.fieldDivisor,
          dustDivisor: render.dustDivisor,
          extrasDivisor: render.extrasDivisor,
          shellsDivisor: render.shellsDivisor,
          digDivisor: render.digDivisor,
          youngDivisor: render.youngDivisor,
          hiiNearFadeStart: render.hiiNearFadeStart,
          hiiNearFadeEnd: render.hiiNearFadeEnd,
          starGrainFeatureScaleNear: render.starGrainFeatureScaleNear,
          starGrainFeatureScaleFar: render.starGrainFeatureScaleFar,
          starGrainWarpAmp: render.starGrainWarpAmp,
          starGrainLodBias: render.starGrainLodBias,
          starGrainFootprintAniso: render.starGrainFootprintAniso,
          starGrainMean: render.starGrainMean,
          cutFloor: render.cutFloor,
        },
      }}
    >
      <SliderGroup title="Sprites">
        <ParamSlider
          label="LOD · min on-screen size"
          value={lod.lodApparent}
          min={0}
          max={0.2}
          step={0.001}
          format={(v) => v.toFixed(3)}
          onChange={(v) => dispatch(lodPatched({ lodApparent: v }))}
          path="lod.lodApparent"
          info="View-dependent: hides sprites smaller than the threshold on screen right now, and brightens the survivors so the field's total light holds. Higher = faster, especially with many galaxies. Fly in and they reappear. 0 disables the cull."
        />
        <ParamSlider
          label="Star target divisor"
          value={render.aggregateDivisor}
          min={1}
          max={6}
          step={1}
          format={(v) => String(Math.round(v))}
          onChange={(v) => dispatch(renderPatched({ aggregateDivisor: Math.round(v) }))}
          path="render.aggregateDivisor"
          info="Stars render into an offscreen at 1/N the canvas and are bilinearly added back into HDR, so their fragment cost — the actual wall — falls as N². 1 is full resolution, the reference the reconstruction has to be judged against. Moving it reallocates that target and rescales the two px knobs above, which clamp in its pixels."
        />
      </SliderGroup>
      {PERF_SLIDER_GROUPS.map((group) => (
        <SliderGroup key={group.title} title={group.title}>
          {group.sliders.map(renderPerfSlider)}
        </SliderGroup>
      ))}
    </CollapsibleSection>
  );
}

export default PerfSection;
