import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { GalaxyAnnotation } from '../../../../tools/@types/galaxyStructure/GalaxyAnnotation';
import { ConflictError } from '../../../../tools/famous-curator/plugin/routes/ConflictError';
import { handleTraceAnnotation } from '../../../../tools/famous-curator/plugin/routes/traceAnnotation';
import { parseGalaxyAnnotation } from '../../../../tools/utils/galaxyStructure/parseGalaxyAnnotation';

const blank: GalaxyAnnotation = {
  version: 3,
  id: 'm0',
  disc: {
    sourceWidth: 10,
    sourceHeight: 10,
    centerPx: [5, 5],
    radiusPx: 4,
    paDeg: 0,
    axisRatio: 1,
  },
  alignment: { rotationDeg: 0, scale: 1 },
  tracer: null,
};

describe('handleTraceAnnotation', () => {
  let repoRoot: string;
  const file = (): string => join(repoRoot, 'data/seeds/galaxy_structures/m0.json');
  beforeEach(() => {
    repoRoot = mkdtempSync(join(tmpdir(), 'trace-'));
  });
  afterEach(() => rmSync(repoRoot, { recursive: true }));

  it('writes one line per flat object, and removes a file that says nothing', () => {
    const done = { ...blank, done: true as const, centre: [{ a: 0.2, b: 0.1, angle: 1 }] };
    handleTraceAnnotation({ repoRoot, id: 'm0', body: done });
    const text = readFileSync(file(), 'utf8');
    expect(text).toContain('{ "a": 0.2, "b": 0.1, "angle": 1 }');
    expect(parseGalaxyAnnotation(text)).toEqual(done);
    handleTraceAnnotation({ repoRoot, id: 'm0', body: blank });
    expect(existsSync(file())).toBe(false);
  });

  it('keeps an alignment with no other work on the galaxy', () => {
    const turned = { ...blank, alignment: { rotationDeg: 4, scale: 1 } };
    handleTraceAnnotation({ repoRoot, id: 'm0', body: turned });
    expect(parseGalaxyAnnotation(readFileSync(file(), 'utf8'))).toEqual(turned);
  });

  it('keeps a drawn disc with no work on it, until it is undone', () => {
    const drawn = { ...blank, disc: { ...blank.disc, drawn: true as const } };
    handleTraceAnnotation({ repoRoot, id: 'm0', body: drawn });
    expect(parseGalaxyAnnotation(readFileSync(file(), 'utf8'))).toEqual(drawn);
    handleTraceAnnotation({ repoRoot, id: 'm0', body: null });
    expect(existsSync(file())).toBe(false);
  });

  it('refuses a write made from an older file than the one on disk', () => {
    const done = { ...blank, done: true as const };
    const { hash } = handleTraceAnnotation({ repoRoot, id: 'm0', body: done, base: 'none' });
    for (const body of [done, null]) {
      expect(() => handleTraceAnnotation({ repoRoot, id: 'm0', body, base: 'none' })).toThrow(
        ConflictError,
      );
    }
    handleTraceAnnotation({ repoRoot, id: 'm0', body: null, base: hash });
    expect(existsSync(file())).toBe(false);
  });

  it('never writes over a file it cannot read', () => {
    mkdirSync(dirname(file()), { recursive: true });
    writeFileSync(file(), '{ half');
    for (const body of [{ ...blank, done: true }, null]) {
      expect(() => handleTraceAnnotation({ repoRoot, id: 'm0', body, base: '*' })).toThrow(
        /unreadable/,
      );
    }
    expect(readFileSync(file(), 'utf8')).toBe('{ half');
  });

  it('refuses a curve with a non-finite node', () => {
    const node = { angle: 0, radius: null, width: 0.1, contrast: 0 };
    const body = {
      ...blank,
      arms: [{ id: 'arm-1', kind: 'arm', parent: null, significance: 1, nodes: [node, node] }],
    };
    expect(() => handleTraceAnnotation({ repoRoot, id: 'm0', body })).toThrow(/invalid curve/);
  });
});

it('refuses a spur of no arm, and a file of an older version', () => {
  const node = { angle: 0, radius: 0.5, width: 0.1, contrast: 1 };
  const spur = {
    id: 'spur-1',
    kind: 'spur',
    parent: 'arm-9',
    significance: 1,
    nodes: [node, node],
  };
  expect(() => parseGalaxyAnnotation(JSON.stringify({ ...blank, arms: [spur] }))).toThrow(/spur/);
  expect(() => parseGalaxyAnnotation(JSON.stringify({ ...blank, version: 2 }))).toThrow(/version/);
});

it('keeps a node in doubt, and refuses any other value of the mark', () => {
  const node = { angle: 0, radius: 0.5, width: 0.1, contrast: 1 };
  const curve = (unsure: unknown) => ({
    id: 'arm-1',
    kind: 'arm',
    parent: null,
    significance: 1,
    nodes: [{ ...node, unsure }, node],
  });
  const parse = (unsure: unknown) =>
    parseGalaxyAnnotation(JSON.stringify({ ...blank, arms: [curve(unsure)] }));
  expect(parse(true).arms![0]!.nodes[0]!.unsure).toBe(true);
  expect(() => parse(false)).toThrow(/invalid curve/);
});
