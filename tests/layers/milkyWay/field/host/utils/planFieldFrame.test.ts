import { describe, expect, it } from 'vitest';

import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';
import { planFieldFrame } from '../../../../../../src/layers/milkyWay/field/host/utils/planFieldFrame';
import { APP_FIELD_TARGET_IDS } from '../../../../../../src/layers/milkyWay/field/data/appFieldTargetIds';
import { FIELD_TARGET_IDS } from '../../../../../../src/layers/milkyWay/field/data/fieldTargetIds';

const segment = (label: string, count = 3) => ({ label, first: 10, count });

// Disc plane is XZ, outer radius 10; the young tier is gone within 0.5 radii of it, full from 1.5.
const OUTER_RADIUS = 10;
const BAND = { gone: 0.5, full: 1.5 };
const ABOVE_DISC: Vec3 = [0, 20, 0];
const IN_DISC: Vec3 = [0, 0.1, 5];
const planAt = (
  segments: ReturnType<typeof segment>[],
  eye: Vec3 = ABOVE_DISC,
  targetIds: typeof FIELD_TARGET_IDS = FIELD_TARGET_IDS,
) => planFieldFrame(segments, targetIds, eye, OUTER_RADIUS, BAND);

describe('planFieldFrame', () => {
  it('encodes dustMap and field first, then each id with components, in FIELD_TARGET_IDS order', () => {
    const plan = planAt([segment('hii:extras'), segment('hii:young')]);
    expect(plan.encodes).toEqual(['dustMap', 'field', 'young', 'extras']);
  });

  it('composites are the encodes minus the dust map, in the same order', () => {
    const plan = planAt([segment('hii:dig'), segment('hii:shells')]);
    expect(plan.composites).toEqual(['field', 'shells', 'dig']);
  });

  it('a tier with no components is in neither list', () => {
    const plan = planAt([segment('hii:shells', 0)]);
    expect(plan.encodes).not.toContain('shells');
    expect(plan.composites).not.toContain('shells');
  });

  it('omits young for an eye in the disc and keeps it above, carrying the fade that decided it', () => {
    const segments = [segment('hii:shells'), segment('hii:young'), segment('hii:dig')];
    const gone = planAt(segments, IN_DISC);
    expect(gone.encodes).toEqual(['dustMap', 'field', 'shells', 'dig']);
    expect(gone.composites).toEqual(['field', 'shells', 'dig']);
    expect(gone.youngDiscFade).toBe(0);
    const above = planAt(segments);
    expect(above.encodes).toContain('young');
    expect(above.youngDiscFade).toBe(1);
  });

  // A planned id without a target would throw at encode (`fieldTargetOf`).
  it('plans no target the host was not given, even with components', () => {
    const plan = planAt([segment('hii:extras')], ABOVE_DISC, APP_FIELD_TARGET_IDS);
    expect(plan.encodes).toEqual(['dustMap', 'field']);
  });
});
