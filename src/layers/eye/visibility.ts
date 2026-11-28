// Data only: `appVisibility.ts` derives core's address types from this.

import type { VisibilityEntry } from '../../@types/engine/layer/VisibilityEntry';
import { EYE } from './bodies/eye';

// `bodies` is the whole off switch: switched off, the eye is out of the frame's scene bodies (no
// draw, pick or probe capture), and its mesh row demands only while it shows.
export const eyeVisibility = [
  { key: 'eye', items: ['eye'], bodies: { eye: [EYE.body] } },
] as const satisfies readonly VisibilityEntry[];
