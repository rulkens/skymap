/** The near plane comes in for the ganglion cell's µm ranges only: every view the eye had before
 * the Cells layer keeps its exact matrix, so the eye with Cells off draws as it did. */
import { describe, expect, it } from 'vitest';
import { bodyFixedOf } from '../../../../src/camera/utils/bodyFixedOf';
import { eyeViewOf } from '../../../../src/camera/utils/eyeViewOf';
import { siteNearCapMm } from '../../../../src/camera/utils/siteNearCapMm';
import { cameraOf } from '../../../../src/params/utils/cameraOf';
import { parseParamsUrl } from '../../../../src/params/utils/parseParamsUrl';
import { sitesOf } from '../../../../src/params/utils/sitesOf';

const viewsOf = (search: string) => {
  const values = parseParamsUrl(search);
  const camera = cameraOf(values);
  const arm = bodyFixedOf(camera);
  return {
    capped: eyeViewOf(arm, 2, 16 / 9, [0, 0], siteNearCapMm(camera, sitesOf(values))),
    plain: eyeViewOf(arm, 2, 16 / 9, [0, 0]),
  };
};

describe('siteNearCapMm', () => {
  it.each([
    '',
    '?site=fovea&range=0.45',
    '?site=fovea&range=0.45&elev=20&pe=2.9',
    '?site=fovea&range=12.9',
    '?cells=1',
    '?cells=1&site=fovea&range=0.45',
  ])('leaves the eye’s own view at "%s" bit for bit', (search) => {
    const { capped, plain } = viewsOf(search);
    expect(Array.from(capped.viewProj)).toEqual(Array.from(plain.viewProj));
  });

  it('brings the near plane to half the turntable’s range round the ganglion cell', () => {
    const { capped, plain } = viewsOf('?cells=1&site=ganglion&range=0.03');
    expect(Array.from(capped.viewProj)).not.toEqual(Array.from(plain.viewProj));
    const values = parseParamsUrl('?cells=1&site=ganglion&range=0.03&pe=0.3');
    // Panned along the chain, it is the pivot's range that counts, not the nucleus's.
    expect(siteNearCapMm(cameraOf(values), sitesOf(values))).toBeCloseTo(0.015, 9);
  });
});
