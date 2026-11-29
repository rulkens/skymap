import type { BenchScene } from '../../../@types/scene/BenchScene';
import type { BenchSceneFrame } from '../../../@types/scene/BenchSceneFrame';
import { SITE_FRAMES } from '../../camera/data/siteFrames.constant';
import { EYE_CENTRE_MM, EYE_EXTENT_MM } from '../../data/eyeBench.constants';

/** The bench's scenes by their link value. The cell is in micrometres round its nucleus centre;
 * its axon and dendrites reach about 90 µm from there (bakeGanglionCell.py). */
export const BENCH_SCENES: Readonly<Record<BenchScene, BenchSceneFrame>> = {
  eye: {
    unitLabel: 'mm',
    metresPerUnit: 1e-3,
    centre: EYE_CENTRE_MM,
    extent: EYE_EXTENT_MM,
    sites: SITE_FRAMES,
  },
  cell: {
    unitLabel: 'µm',
    metresPerUnit: 1e-6,
    centre: [0, 0, 0],
    extent: 110,
    sites: [],
    modelRoot: 'ganglion',
  },
};
