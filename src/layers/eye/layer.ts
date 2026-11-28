/**
 * The eye Layer: a human eyeball at true scale, lying in Søndermarken looking up, for testing the
 * camera down to millimetres. Drawn by the photoreal renderer once its slot has loaded, by core's
 * stand-in sphere until then (glints through its own renderer); off by default, switched on by `layers=eye` or the Debug
 * panel's go-to. It owns the `eye` selection kind (unpicked, uncaptioned); its card is the body card.
 */

import { defineLayer } from '../../services/engine/layer/defineLayer';
import { EYE_BODY_ROWS } from './bodies/eyeBodyRows';
import { eyeAssetRows } from './globe/load/eyeAssetRows';
import { eyeLayerSettings } from './state/slices';
import { eyeVisibility } from './visibility';
import { create } from './create';
import { destroy } from './destroy';
import { eyeMeshesPass } from './globe/passes/eyeMeshesPass';
import { glintsPassOver } from '../../services/engine/frame/glintsPassOver';
import { EYE_ROSTER } from './globe/data/eyeRoster';
import { eyeSelectionRow } from './selection/eyeSelectionRow';
import { eyeSelectionKinds } from './selection/kinds';
import EyeSectionContainer from './globe/ui/EyeSectionContainer';
import BodyDetailCardContainer from '../body/card/ui/BodyDetailCardContainer';
import CompactBodyCard from '../../components/InfoCard/CompactBodyCard/CompactBodyCard';

export const eyeLayer = defineLayer({
  name: 'eye',
  bodies: EYE_BODY_ROWS,
  settings: eyeLayerSettings,
  visibility: eyeVisibility,
  create,
  destroy,
  assets: eyeAssetRows,
  passes: (runtime) => [
    eyeMeshesPass(runtime),
    glintsPassOver('eye-glints', EYE_ROSTER, runtime.glintRenderer),
  ],
  selection: { kinds: eyeSelectionKinds, rows: () => [eyeSelectionRow()] },
  ui: [
    { slot: 'debug', content: EyeSectionContainer },
    {
      slot: 'detailCard',
      content: { type: 'eye', Detail: BodyDetailCardContainer, Compact: CompactBodyCard },
    },
  ],
});
