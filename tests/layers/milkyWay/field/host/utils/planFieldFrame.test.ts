import { describe, expect, it } from 'vitest';

import { planFieldFrame } from '../../../../../../src/layers/milkyWay/field/host/utils/planFieldFrame';
import { APP_FIELD_TARGET_IDS } from '../../../../../../src/layers/milkyWay/field/data/appFieldTargetIds';
import { FIELD_TARGET_IDS } from '../../../../../../src/layers/milkyWay/field/data/fieldTargetIds';

const segment = (label: string, count = 3) => ({ label, first: 10, count });

describe('planFieldFrame', () => {
  it('encodes dustMap and field first, then each id with components, in FIELD_TARGET_IDS order', () => {
    const plan = planFieldFrame(
      [segment('hii:extras'), segment('hii:young')],
      FIELD_TARGET_IDS,
      1,
      false,
    );
    expect(plan.encodes).toEqual(['dustMap', 'field', 'young', 'extras']);
  });

  it('composites are the encodes minus the dust map, in the same order', () => {
    const plan = planFieldFrame(
      [segment('hii:dig'), segment('hii:shells')],
      FIELD_TARGET_IDS,
      1,
      false,
    );
    expect(plan.composites).toEqual(['field', 'shells', 'dig']);
  });

  it('a tier with no components is in neither list', () => {
    const plan = planFieldFrame([segment('hii:shells', 0)], FIELD_TARGET_IDS, 1, false);
    expect(plan.encodes).not.toContain('shells');
    expect(plan.composites).not.toContain('shells');
  });

  // A `fromCache` id skips its splat pass, so one that was never built would leave its target stale.
  it('lists the cached tiers it encodes, and none when not served', () => {
    const noDig = [segment('hii:shells')];
    expect(planFieldFrame(noDig, FIELD_TARGET_IDS, 1, true).fromCache).toEqual([
      'dustMap',
      'field',
    ]);
    const withDig = [segment('hii:dig'), segment('hii:young')];
    expect(planFieldFrame(withDig, FIELD_TARGET_IDS, 1, true).fromCache).toEqual([
      'dustMap',
      'field',
      'dig',
    ]);
    expect(planFieldFrame(withDig, FIELD_TARGET_IDS, 1, false).fromCache).toEqual([]);
  });

  // The app times the field as one span that closes on the last id: it must be the last pass.
  it('lists the cached tiers first when served, and composites in target order either way', () => {
    const segments = [segment('hii:dig'), segment('hii:young')];
    const served = planFieldFrame(segments, FIELD_TARGET_IDS, 1, true);
    expect(served.encodes).toEqual(['dustMap', 'field', 'dig', 'young']);
    expect(served.composites).toEqual(['field', 'young', 'dig']);
  });

  it('planFieldFrame omits young at fade 0', () => {
    const segments = [segment('hii:shells'), segment('hii:young'), segment('hii:dig')];
    const gone = planFieldFrame(segments, FIELD_TARGET_IDS, 0, false);
    expect(gone.encodes).toEqual(['dustMap', 'field', 'shells', 'dig']);
    expect(gone.composites).toEqual(['field', 'shells', 'dig']);
    expect(planFieldFrame(segments, FIELD_TARGET_IDS, 0.01, false).encodes).toContain('young');
  });

  // A planned id without a target would throw at encode (`fieldTargetOf`).
  it('plans no target the host was not given, even with components', () => {
    const plan = planFieldFrame([segment('hii:extras')], APP_FIELD_TARGET_IDS, 1, false);
    expect(plan.encodes).toEqual(['dustMap', 'field']);
  });
});
