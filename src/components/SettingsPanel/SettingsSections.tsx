/**
 * SettingsSections — the Layers' own `ui` sections (composition order, D13),
 * then the core containers. Shared by the desktop Panel and the phone sheet;
 * store reach lives in the containers it renders.
 */

import { memo, useMemo } from 'react';
import type { ReactNode } from 'react';
import type { Layer } from '../../@types/engine/layer/Layer';
import { APP_LABELS_AND_GUIDES_REGISTRY } from '../../compositions/appLabelsAndGuidesRows';
import { layerUiEntries } from '../../utils/layer/layerUiEntries';
import LabelsAndGuidesSectionContainer from '../containers/LabelsAndGuidesSectionContainer';
import DisplaySectionContainer from '../containers/DisplaySectionContainer';
import CameraControlsSectionContainer from '../containers/CameraControlsSectionContainer';

export type SettingsSectionsProps = {
  /** The composed Layers whose `main` sections render first, in order. */
  layers: readonly Layer<string, unknown>[];
};

export const SettingsSections = memo(function SettingsSections({
  layers,
}: SettingsSectionsProps): ReactNode {
  const mainSections = useMemo(() => layerUiEntries(layers, 'main'), [layers]);
  return (
    <>
      {mainSections.map(({ content: Section, title }, index) => (
        <Section key={index} title={title} />
      ))}
      <LabelsAndGuidesSectionContainer layerRows={APP_LABELS_AND_GUIDES_REGISTRY} />
      <DisplaySectionContainer />
      <CameraControlsSectionContainer />
    </>
  );
});
