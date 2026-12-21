import type { ReactNode } from 'react';
import type { RenderSliderGroup } from '../../../@types/data/RenderSliderGroup';
import { useAppDispatch, useAppSelector } from '../../state/hooks';
import { lodPatched } from '../../state/slices/lodSlice';
import { renderPatched } from '../../state/slices/renderSlice';
import ParamSlider from '../../../../../packages/shared/src/components/common/ParamSlider/ParamSlider';
import SliderGroup from '../../../../../src/components/common/SliderGroup/SliderGroup';

type RenderSliderGroupsProps = {
  readonly groups: readonly RenderSliderGroup[];
};

/** One `SliderGroup` per table group; each row reads and writes the slice its `bag` names. */
function RenderSliderGroups({ groups }: RenderSliderGroupsProps): ReactNode {
  const dispatch = useAppDispatch();
  const lod = useAppSelector((state) => state.lod);
  const render = useAppSelector((state) => state.render);

  return groups.map((group) => (
    <SliderGroup key={group.title} title={group.title}>
      {group.sliders.map((spec) => (
        <ParamSlider
          key={spec.key}
          label={spec.label}
          value={spec.bag === 'lod' ? lod[spec.key] : render[spec.key]}
          min={spec.min}
          max={spec.max}
          step={spec.step}
          format={spec.format}
          onChange={(v) => {
            const next = spec.round ? Math.round(v) : v;
            dispatch(
              spec.bag === 'lod'
                ? lodPatched({ [spec.key]: next })
                : renderPatched({ [spec.key]: next }),
            );
          }}
          path={`${spec.bag}.${spec.key}`}
          info={spec.info}
        />
      ))}
    </SliderGroup>
  ));
}

export default RenderSliderGroups;
