import BandIcon from '../../../../../../../packages/shared/src/components/icons/BandIcon/BandIcon';
import BulgeIcon from '../../../../../../../packages/shared/src/components/icons/BulgeIcon/BulgeIcon';
import CoverageIcon from '../../../../../../../packages/shared/src/components/icons/CoverageIcon/CoverageIcon';
import CurveIcon from '../../../../../../../packages/shared/src/components/icons/CurveIcon/CurveIcon';
import DashedCurveIcon from '../../../../../../../packages/shared/src/components/icons/DashedCurveIcon/DashedCurveIcon';
import DiscRingIcon from '../../../../../../../packages/shared/src/components/icons/DiscRingIcon/DiscRingIcon';
import DustIcon from '../../../../../../../packages/shared/src/components/icons/DustIcon/DustIcon';
import FaceOnIcon from '../../../../../../../packages/shared/src/components/icons/FaceOnIcon/FaceOnIcon';
import SplitPaneIcon from '../../../../../../../packages/shared/src/components/icons/SplitPaneIcon/SplitPaneIcon';

export const VIEW_TOGGLES = [
  ['curves', 'Arms', 'c', CurveIcon],
  ['bands', 'Widths', 'b', BandIcon],
  ['auto', 'Automatic', 'h', DashedCurveIcon],
  ['ellipses', 'Bulge / bar', 'u', BulgeIcon],
  ['disc', 'Disc', 'i', DiscRingIcon],
  ['faceOn', 'Face-on', 'f', FaceOnIcon],
  ['polar', 'Polar view', 'e', SplitPaneIcon],
  ['coverage', 'Coverage', 'v', CoverageIcon],
  ['dust', 'Dust', 'd', DustIcon],
] as const;
