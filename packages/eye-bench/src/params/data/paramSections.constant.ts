import EyeIcon from '../../../../shared/src/components/icons/EyeIcon/EyeIcon';
import type { ParamSectionRow } from '../../../@types/params/ParamSectionRow';
import CameraIcon from '../../ui/icons/CameraIcon/CameraIcon';
import CutIcon from '../../ui/icons/CutIcon/CutIcon';
import GaugeIcon from '../../ui/icons/GaugeIcon/GaugeIcon';
import LayersIcon from '../../ui/icons/LayersIcon/LayersIcon';
import LightIcon from '../../ui/icons/LightIcon/LightIcon';
import MuscleIcon from '../../ui/icons/MuscleIcon/MuscleIcon';

/** The panel's sections, top to bottom, each with its header's icon. */
export const PARAM_SECTIONS: readonly ParamSectionRow[] = [
  { name: 'Eye', icon: EyeIcon },
  { name: 'Model', icon: LayersIcon },
  { name: 'Cut', icon: CutIcon },
  { name: 'Lighting', icon: LightIcon },
  { name: 'Muscle', icon: MuscleIcon, folded: true },
  { name: 'Camera', icon: CameraIcon },
  { name: 'Passes', icon: GaugeIcon },
];
