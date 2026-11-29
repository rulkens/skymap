import { describe, expect, it } from 'vitest';
import type { SurfaceSiteId } from '../../../../../../src/@types/scene/SurfaceSiteId';
import { BENCH_SCENES } from '../../../../src/scene/data/benchScenes.constant';
import { scaleInfoOf } from '../../../../src/utils/scale/scaleInfoOf';

const at = (distMm: number) => ({
  arm: 'body' as const,
  pose: {
    yawDeg: 0,
    rollDeg: 0,
    pitchDeg: 0,
    distMm,
    panMm: [0, 0, 0] as [number, number, number],
  },
});

// 30° fov, 1000 px tall, 120 px target: the bar spans 120 / 1000 · 2 · tan 15° ≈ 0.0643 of the depth.
describe('scaleInfoOf', () => {
  it('measures at the orbit target on the body arm, in mm', () => {
    expect(scaleInfoOf(at(60), 1600, 1000, BENCH_SCENES.eye.metresPerUnit)?.label).toBe('2.00 mm');
  });

  it('measures at the site on the site arm, in µm from the closest fovea view', () => {
    const siteId = 'fovea' as SurfaceSiteId;
    const pose = { siteId, headingRad: 0, elevationRad: 0, rangeM: 0.45e-3 };
    const { metresPerUnit } = BENCH_SCENES.eye;
    expect(scaleInfoOf({ arm: 'site', pose }, 1600, 1000, metresPerUnit)?.label).toBe('20.0 µm');
  });

  // The cell's camera rows count µm: the same 60 on the bar reads a thousand times smaller.
  it('reads the cell scene in µm, from the whole tree to one mitochondrion', () => {
    const { metresPerUnit } = BENCH_SCENES.cell;
    expect(scaleInfoOf(at(250), 1600, 1000, metresPerUnit)?.label).toBe('10.0 µm');
    expect(scaleInfoOf(at(60), 1600, 1000, metresPerUnit)?.label).toBe('2.00 µm');
    expect(scaleInfoOf(at(0.4), 1600, 1000, metresPerUnit)?.label).toBe('0.02 µm');
  });
});
