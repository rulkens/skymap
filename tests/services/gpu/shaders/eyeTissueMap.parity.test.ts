/**
 * The tissue map's generator (`buildTissueMap.py`, ids in `tissueRegions.py`) and the cut face share
 * its layout and id table by hand. A drift still renders a plausible section, only shifted by a few
 * texels or with one tissue in another's colour, so nothing else would catch it.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { EYE_TISSUES } from '../../../../src/layers/eye/globe/data/cutFace/eyeTissues.constant';

const read = (path: string): string => readFileSync(join(process.cwd(), path), 'utf8');
const SCRIPTS = 'packages/eye-bench/scripts/';
const BUILD = read(`${SCRIPTS}buildTissueMap.py`);
const REGIONS = read(`${SCRIPTS}tissueRegions.py`);
const FRAGMENT = read('src/services/gpu/shaders/eye/cutFaceFragment.wesl');
const VERTEX = read('src/services/gpu/shaders/eye/vertexCutFace.wesl');
const CORNEA_SHELL = read('src/services/gpu/shaders/eye/corneaShell.wesl');

const numbersOf = (source: string, pattern: RegExp): number[] => {
  const captured = pattern.exec(source)?.[1];
  if (captured === undefined) throw new Error(`no match for ${pattern}`);
  return captured.split(',').map(Number);
};
const wesl = (source: string, name: string): number[] =>
  numbersOf(source, new RegExp(`const ${name}(?:: \\w+)? = (?:vec\\d<f32>\\()?([-0-9., ]+)`));

const [texelMm] = numbersOf(BUILD, /^TEXEL_MM = ([0-9.]+)/m);
const [zTopMm] = numbersOf(BUILD, /^Z_TOP = ([-0-9.]+)/m);
const [width, height] = numbersOf(BUILD, /^WIDTH, HEIGHT = ([0-9, ]+)/m);

it('the cut face decodes the map with the generator’s layout and encoding', () => {
  expect(wesl(FRAGMENT, 'MAP_TEXEL_MM')).toEqual([texelMm]);
  expect(wesl(FRAGMENT, 'MAP_Z_TOP_MM')).toEqual([zTopMm]);
  expect(wesl(FRAGMENT, 'MAP_SIZE')).toEqual([width, height]);
  expect(wesl(FRAGMENT, 'MAP_SDF_RANGE_MM')).toEqual(
    numbersOf(BUILD, /^SDF_RANGE_MM = ([0-9.]+)/m),
  );
});

it('the cut face square covers the whole map in any plane', () => {
  const halfLengthMm = (height! * texelMm!) / 2;
  const [, , centreZ] = wesl(VERTEX, 'MAP_CENTRE_MM');
  expect(centreZ).toBeCloseTo(zTopMm! - halfLengthMm, 6);
  const [reachMm] = wesl(VERTEX, 'MAP_REACH_MM');
  expect(reachMm).toBeGreaterThanOrEqual(Math.hypot(width! * texelMm!, halfLengthMm));
});

it('the cut face knows each tissue’s outer and sideways neighbours as the depth channel does', () => {
  const ids = new Map(EYE_TISSUES.map(({ key }, id) => [key as string, id]));
  const maskOf = (names: string): number =>
    [...names.matchAll(/'(\w+)'/g)].reduce((mask, [, name]) => mask | (1 << ids.get(name!)!), 0);
  const expected = { outer: EYE_TISSUES.map(() => 0), side: EYE_TISSUES.map(() => 0) };
  const faces = /^DEPTH_FACES = \{\n([\s\S]*?)\n\}/m.exec(BUILD)?.[1] ?? '';
  for (const [, key, outer, side] of faces.matchAll(
    /'(\w+)': \((\{[^}]*\}), (set\(\)|\{[^}]*\})\)/g,
  )) {
    expected.outer[ids.get(key!)!] = maskOf(outer!);
    expected.side[ids.get(key!)!] = maskOf(side!);
  }
  const masks = (name: string): number[] =>
    (new RegExp(`const ${name} = array<u32, \\d+>\\(([^)]*)\\)`).exec(FRAGMENT)?.[1] ?? '')
      .split(',')
      .map((word) => Number.parseInt(word.trim(), 16));
  expect(expected.outer.some((mask) => mask > 0)).toBe(true);
  expect(masks('OUTER_NEIGHBOURS')).toEqual(expected.outer);
  expect(masks('SIDE_NEIGHBOURS')).toEqual(expected.side);
});

it('the look table follows the generator’s tissue ids', () => {
  const keys = [...REGIONS.matchAll(/^\s+(\d+): \('(\w+)',/gm)].map((m) => [Number(m[1]), m[2]]);
  expect(EYE_TISSUES.map(({ key }, id) => [id, key])).toEqual(keys);
  expect(wesl(FRAGMENT, 'TISSUE_COUNT')).toEqual([EYE_TISSUES.length]);
});

it('the cut face names each tissue it singles out by its table id', () => {
  const ids = new Map(EYE_TISSUES.map(({ key }, id) => [key as string, id]));
  const named = {
    SCLERA: 'sclera',
    RETINA: 'retina',
    IRIS: 'iris',
    LENS_CORTEX: 'lens_cortex',
    LENS_NUCLEUS: 'lens_nucleus',
  };
  for (const [name, key] of Object.entries(named)) {
    expect(numbersOf(FRAGMENT, new RegExp(`const ${name}: u32 = (\\d+)u`)), name).toEqual([
      ids.get(key),
    ]);
  }
  expect(numbersOf(CORNEA_SHELL, /const CORNEA: u32 = (\d+)u/), 'CORNEA').toEqual([
    ids.get('cornea'),
  ]);
});
