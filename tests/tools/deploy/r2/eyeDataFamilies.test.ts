/**
 * The eye is held off R2 until its licences are ruled (the switch in dataFamilies.ts), so no eye
 * file may become syncable by accident, and `eye/cells/` never may. The held rows must still
 * claim every file the app fetches, so flipping the switch ships no manifest that 404s.
 */
import { describe, expect, it } from 'vitest';
import * as eyeAssetFiles from '../../../../src/layers/eye/globe/data/eyeAssetFiles.constants';
import { allowDataFile } from '../../../../tools/deploy/r2/allowDataFile';
import { dataFamilyOf } from '../../../../tools/deploy/r2/dataFamilyOf';
import { EYE_DATA_FAMILIES } from '../../../../tools/deploy/r2/eyeDataFamilies';

const MODEL = { label: 'eye-model', gzipOnWire: true };
const MAP = { label: 'eye-map', gzipOnWire: false };
const SIDECAR = { label: 'eye-map-sidecar', gzipOnWire: false };
const ENV = { label: 'eye-environment', gzipOnWire: true };
const OCT = { label: 'eye-oct', gzipOnWire: true };

const HELD: [string, typeof MODEL][] = [
  ['eye/whole-eye.a3f19c2e.glb', MODEL],
  ['eye/iris-polar-relief.a3f19c2e.png', MAP],
  ['eye/nerve-sheath.a3f19c2e.json', SIDECAR],
  ['eye/retina-oct.a3f19c2e.json', SIDECAR],
  ['eye/retina-oct-layers.r16', OCT],
  ['eye/retina-oct-flow.a3f19c2e.png', MAP],
  ['eye/retina-oct.astc6.L0.a3f19c2e.bin', OCT],
  ['eye/retina-oct.r8.L2.bin', OCT],
  ['eye/env/environments.a3f19c2e.json', ENV],
  ['eye/env/studio_small_09.cube.a3f19c2e.f16', ENV],
  ['eye/env/noon_grass.preview.png', ENV],
];

const NEVER = [
  // The eye's raw inputs and bench leftovers must not be mistaken for the baked names.
  'eye/polar_relief.png',
  'eye/whole-eye-de98.glb',
  'eye/env/studio_small_09.cube.f16.part',
  'eye/env/studio_small_09.hdr',
  'eye/studio_small_09.cube.f16',
  'eye/env/sub/studio.cube.f16',
  'whole-eye.glb',
  'sclera-disc.png',
  'eye/notes.json',
  'eye/retina-oct.r8.L3.bin',
  'eye/oct-10334-flat.npy',
  // HFseg1-derived cells: no data licence, local for good.
  'eye/cells/ganglion-cell.glb',
  'eye/cells/ganglion-chain.a3f19c2e.glb',
  'eye/cells/ganglion-chain.json',
  'eye/cells/ganglion-neighbours.glb',
  'eye/cells/chromatin-cube.bin',
  'eye/cells/backup-pre-c2/ganglion-cell.glb',
  'eye/cells/whole-eye.glb',
  'eye/cells/retina-oct.json',
];

/** Every `EYE_*_FILE(S)` the app fetches, plus one environment's files under `EYE_ENVIRONMENT_DIR`. */
const FETCHED = [
  ...Object.entries(eyeAssetFiles).flatMap(([name, value]) =>
    /^EYE_\w+_FILES?$/.test(name)
      ? typeof value === 'string'
        ? [value]
        : Object.values(value)
      : [],
  ),
  ...['environments.json', 'lebombo.json', 'lebombo.cube.f16'].map(
    (file) => `${eyeAssetFiles.EYE_ENVIRONMENT_DIR}/${file}`,
  ),
];

describe('the eye on R2', () => {
  it.each([...HELD.map(([path]) => path), ...NEVER, ...FETCHED])(
    'is held off the sync and the manifest: %s',
    (path) => {
      expect(dataFamilyOf(path)).toBeNull();
      expect(allowDataFile(path)).toBe(false);
    },
  );

  it.each(HELD)('the held rows keep each file’s family and encoding: %s', (path, expected) => {
    const family = dataFamilyOf(path, EYE_DATA_FAMILIES);
    expect(family && { label: family.label, gzipOnWire: family.gzipOnWire }).toEqual(expected);
  });

  it('the held rows claim every file the app fetches', () => {
    expect(FETCHED.length).toBeGreaterThan(10);
    expect(FETCHED.filter((path) => dataFamilyOf(path, EYE_DATA_FAMILIES) === null)).toEqual([]);
  });

  it.each(NEVER)('no held row claims a raw input or a cell: %s', (path) => {
    expect(dataFamilyOf(path, EYE_DATA_FAMILIES)).toBeNull();
  });
});
