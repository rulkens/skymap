/**
 * eyeMeshesPass — the eye as a lit mesh on Earth's body-m row, through core's one mesh handle,
 * in its baked maps. Unpicked: deep links reach it.
 */

import { meshBodiesPassOver } from '../../../../services/engine/frame/meshBodiesPassOver';
import { EYE_ROSTER } from '../data/eyeRoster';

export const eyeMeshesPass = meshBodiesPassOver('eye-meshes', EYE_ROSTER, () => null);
