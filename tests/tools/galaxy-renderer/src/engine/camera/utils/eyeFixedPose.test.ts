import { describe, expect, it } from 'vitest';

import type { Vec3 } from '../../../../../../../packages/shared/src/@types/math/Vec3';
import { FIELD_CACHE_EYE_TOLERANCE } from '../../../../../../../src/layers/milkyWay/field/cache/data/fieldCacheEyeTolerance';
import { distance3 } from '../../../../../../../src/utils/math/distance3';
import { orbitEye } from '../../../../../../../tools/galaxy-renderer/src/engine/camera/orbitEye';
import { eyeFixedPose } from '../../../../../../../tools/galaxy-renderer/src/engine/camera/utils/eyeFixedPose';

describe('eyeFixedPose', () => {
  // The cache is served only while the eye stays within its tolerance.
  it('leaves orbitEye at the eye for any az and el', () => {
    const eye: Vec3 = [4.3, 0.147, 2.35];
    for (let i = 0; i < 400; i++) {
      const pose = eyeFixedPose(eye, 0.5 + i * 0.01, Math.sin(i * 0.37) * 1.5, 4.9068);
      const back = orbitEye(pose.az, pose.el, pose.dist, pose.target!);
      expect(distance3(back, eye)).toBeLessThan(FIELD_CACHE_EYE_TOLERANCE / 1000);
    }
  });
});
