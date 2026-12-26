import { describe, expect, it } from 'vitest';
import { subjectSizeFade } from '../../../src/utils/labels/subjectSizeFade';
import { LABEL_STYLES } from '../../../src/data/labels/labelStyles';

// Earth's diameter over the short side at the opening pose, 1728×1000.
const STARTUP_PX = 410;
const fade = (style: Parameters<typeof subjectSizeFade>[0]): number =>
  subjectSizeFade(style, STARTUP_PX * 1.6, 1600, 1e9, 1, false);

describe('subjectSizeFade', () => {
  it('has dissolved a caption once its 3-radii lift puts it off screen', () => {
    expect(subjectSizeFade(LABEL_STYLES.caption, STARTUP_PX, 1000, 1e9, 1)).toBe(0);
    expect(subjectSizeFade(LABEL_STYLES.caption, 200, 1000, 1e9, 1)).toBe(1);
  });

  it('keeps the fill-the-view band for a lower lift or a centred name', () => {
    // 0.656 of the short side: still under the 2/3 where that band starts.
    expect(fade(LABEL_STYLES.lightTime)).toBe(1);
    expect(fade(LABEL_STYLES.galaxyCluster)).toBe(1);
  });
});
